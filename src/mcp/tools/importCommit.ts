import { z } from 'zod';
import { format as formatDate, parse as parseDate } from 'date-fns';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { parseCsvLenient } from '@/csv/parseLenient';
import {
  csvParseFailed,
  invalidInput,
  mappingInvalid,
  phaseMismatch,
  workdirMissing,
} from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import {
  ClassificationSchema,
  ImportMappingSchema,
  type Classification,
  type ImportMapping,
} from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import {
  McpFsError,
  appendDecision,
  readState,
  recordDecisionFromError,
  workdirVaultRel,
  writeState,
  writeStructured,
} from '@/mcp/workdir';
import type { ImportResult as PipelineImportResult } from '@/import/types';

export const IMPORT_COMMIT_NAME = 'import_commit';

export const ImportCommitInputShape = {
  slug: z.string().min(1),
} as const;

const InputSchema = z.object(ImportCommitInputShape);

export type FxBackfillStatus = 'ok' | 'partial' | 'failed';

export interface ImportCommitResult {
  readonly slug: string;
  readonly workdirPath: string;
  readonly inserted: number;
  readonly skipped: number;
  readonly failed: number;
  readonly fxBackfillStatus: FxBackfillStatus;
  readonly durationMs: number;
}

export interface ImportCommitDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
  readonly runImport: (canonicalCsv: string) => Promise<PipelineImportResult>;
  readonly backfillFx: (
    pairs: ReadonlyArray<{ date: string; currency: string }>,
  ) => Promise<FxBackfillStatus>;
  readonly clock?: () => Date;
}

interface QueueEntry {
  readonly slug: string;
  readonly run: () => Promise<void>;
}

const queue: QueueEntry[] = [];
let running: { slug: string } | null = null;

export function _resetCommitQueueForTests(): void {
  queue.length = 0;
  running = null;
}

async function acquireSlot<T>(slug: string, fn: () => Promise<T>): Promise<T> {
  if ((running && running.slug === slug) || queue.some((q) => q.slug === slug)) {
    throw new McpFsError(
      phaseMismatch({
        hint: 'commit already in flight or queued for this slug',
        details: { inFlightSlug: slug },
      }),
    );
  }
  return new Promise<T>((resolve, reject) => {
    const entry: QueueEntry = {
      slug,
      run: async () => {
        running = { slug };
        try {
          const result = await fn();
          resolve(result);
        } catch (error) {
          reject(error);
        } finally {
          running = null;
          const next = queue.shift();
          if (next) void next.run();
        }
      },
    };
    if (running === null) {
      void entry.run();
    } else {
      queue.push(entry);
    }
  });
}

export async function importCommitExec(
  deps: ImportCommitDeps,
  input: { slug: string },
): Promise<ImportCommitResult> {
  return acquireSlot(input.slug, async () => {
    const clock = deps.clock ?? (() => new Date());
    const workdir = workdirVaultRel(input.slug);
    if (!(await deps.fs.exists(workdir))) {
      throw new McpFsError(workdirMissing({ details: { slug: input.slug } }));
    }
    const now = clock();
    await writeState(deps.fs, input.slug, { phase: 'commit', lastError: null }, now);
    await appendDecision(deps.fs, input.slug, {
      phase: 'commit',
      message: 'enter: import_commit',
      now,
    });
    // state.csvPath is kept as audit only; the source of truth after import_create_workdir is
    // <workdir>/source.csv (heal tools only ever rewrite that copy).
    await readState(deps.fs, input.slug);
    const mapping = await loadMapping(deps.fs, workdir);
    const classifications = await loadClassifications(deps.fs, workdir);
    const sourceCsv = await deps.fs.read(`${workdir}/source.csv`);
    const canonical = buildCanonicalCsv(sourceCsv, mapping, classifications);
    const start = clock().getTime();
    let result: PipelineImportResult;
    try {
      result = await deps.runImport(canonical);
    } catch (error) {
      const failNow = clock();
      await writeState(
        deps.fs,
        input.slug,
        { phase: 'error', lastError: `runImport threw: ${String(error)}` },
        failNow,
      );
      await recordDecisionFromError(deps.fs, input.slug, 'commit', error, failNow);
      throw error;
    }
    if (!result.ok) {
      const lastError = `import stage=${result.stage}`;
      const failNow = clock();
      await writeState(deps.fs, input.slug, { phase: 'error', lastError }, failNow);
      const pipelineError = new McpFsError(
        mappingInvalid({
          hint: 'import pipeline rejected the canonical CSV',
          details: {
            stage: result.stage,
            rowErrors: result.rowErrors ?? [],
            transferErrors: result.transferErrors ?? [],
          },
        }),
      );
      await recordDecisionFromError(deps.fs, input.slug, 'commit', pipelineError, failNow);
      throw pipelineError;
    }
    const pairs = uniqueFxPairs(result.summary.fxBackfillPairs);
    const fxBackfillStatus = pairs.length === 0 ? 'ok' : await deps.backfillFx(pairs);
    const durationMs = clock().getTime() - start;
    const commitResult: ImportCommitResult = {
      slug: input.slug,
      workdirPath: workdir,
      inserted: result.summary.importedRows,
      skipped: result.summary.enrichedRows,
      failed: 0,
      fxBackfillStatus,
      durationMs,
    };
    await writeStructured({
      fs: deps.fs,
      workdirVaultRel: workdir,
      filename: 'result.json',
      data: commitResult,
    });
    const doneNow = clock();
    await writeState(deps.fs, input.slug, { phase: 'done' }, doneNow);
    await appendDecision(deps.fs, input.slug, {
      phase: 'done',
      message: `done: inserted=${commitResult.inserted}, skipped=${commitResult.skipped}, failed=${commitResult.failed}, fx=${fxBackfillStatus}, durationMs=${durationMs}`,
      now: doneNow,
    });
    deps.mcpLog.importCommit({
      slug: input.slug,
      inserted: commitResult.inserted,
      skipped: commitResult.skipped,
      failed: commitResult.failed,
      durationMs,
    });
    return commitResult;
  });
}

function uniqueFxPairs(
  pairs: ReadonlyArray<{ date: string; currency: string }>,
): Array<{ date: string; currency: string }> {
  const seen = new Set<string>();
  const out: Array<{ date: string; currency: string }> = [];
  for (const p of pairs) {
    const key = `${p.date}|${p.currency}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ date: p.date, currency: p.currency });
  }
  return out;
}

async function loadMapping(fs: FileAdapterLike, workdir: string): Promise<ImportMapping> {
  const path = `${workdir}/mapping.json`;
  if (!(await fs.exists(path))) {
    throw new McpFsError(mappingInvalid({ hint: 'mapping.json missing', details: { path } }));
  }
  const raw = await fs.read(path);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new McpFsError(mappingInvalid({ hint: 'mapping.json not JSON', details: { path } }));
  }
  const safe = ImportMappingSchema.safeParse(parsed);
  if (!safe.success) {
    throw new McpFsError(
      mappingInvalid({ hint: 'mapping.json schema invalid', details: safe.error.issues }),
    );
  }
  return safe.data;
}

async function loadClassifications(
  fs: FileAdapterLike,
  workdir: string,
): Promise<Map<number, Classification>> {
  const path = `${workdir}/classifications.jsonl`;
  if (!(await fs.exists(path))) return new Map();
  const raw = await fs.read(path);
  const out = new Map<number, Classification>();
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      continue;
    }
    const safe = ClassificationSchema.safeParse(parsed);
    if (safe.success) out.set(safe.data.rowIndex, safe.data);
  }
  return out;
}

const CANONICAL_HEADERS = [
  'date',
  'amount',
  'currency',
  'category',
  'description',
  'account',
  'transaction_id',
  'transfer_id',
] as const;

function buildCanonicalCsv(
  sourceCsv: string,
  mapping: ImportMapping,
  classifications: ReadonlyMap<number, Classification>,
): string {
  const parsed = parseCsvLenient(sourceCsv);
  if (!parsed.ok) {
    throw new McpFsError(csvParseFailed({ hint: parsed.hint, details: parsed.details }));
  }
  const rows = parsed.rows;
  const canonicalRows: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const remapped = applyMapping(rows[i]!, mapping, i, classifications);
    canonicalRows.push(serializeCanonicalRow(remapped));
  }
  return [CANONICAL_HEADERS.join(','), ...canonicalRows].join('\n') + '\n';
}

function applyMapping(
  raw: Record<string, string>,
  mapping: ImportMapping,
  rowIndex: number,
  classifications: ReadonlyMap<number, Classification>,
): Record<string, string> {
  const fields = mapping.csvFields;
  let dateRaw = (raw[fields.date] ?? '').trim();
  const descriptionRaw = (raw[fields.description] ?? '').trim();
  let amountRaw = '';
  if (mapping.amountSign === 'split-credit-debit' && mapping.splitCredit) {
    const credit = (raw[mapping.splitCredit.credit] ?? '').trim();
    const debit = (raw[mapping.splitCredit.debit] ?? '').trim();
    if (credit.length > 0) amountRaw = credit;
    else if (debit.length > 0) amountRaw = `-${debit.replace(/^-/, '')}`;
  } else {
    const ax = (raw[fields.amount ?? ''] ?? '').trim();
    if (mapping.amountSign === 'invert' && ax.length > 0) {
      amountRaw = ax.startsWith('-') ? ax.slice(1) : `-${ax}`;
    } else {
      amountRaw = ax;
    }
  }
  const currency =
    fields.currency !== undefined && fields.currency.length > 0
      ? (raw[fields.currency] ?? '').trim()
      : (mapping.defaultCurrency ?? '').toUpperCase();
  const account =
    fields.account !== undefined && fields.account.length > 0
      ? (raw[fields.account] ?? '').trim()
      : (mapping.defaultAccount ?? '').trim();
  let category =
    fields.category !== undefined && fields.category.length > 0
      ? (raw[fields.category] ?? '').trim()
      : '';
  const cls = classifications.get(rowIndex);
  if (cls) category = cls.category;

  if (dateRaw.length > 0 && mapping.dateFormat !== 'yyyy-MM-dd') {
    const parsed = parseDate(dateRaw, mapping.dateFormat, new Date(2000, 0, 1));
    if (!Number.isNaN(parsed.getTime())) {
      dateRaw = formatDate(parsed, 'yyyy-MM-dd');
    }
  }

  return {
    date: dateRaw,
    amount: amountRaw,
    currency,
    category,
    description: descriptionRaw,
    account,
    transaction_id: (raw[fields.transaction_id ?? ''] ?? '').trim(),
    transfer_id: (raw[fields.transfer_id ?? ''] ?? '').trim(),
  };
}

function serializeCanonicalRow(row: Record<string, string>): string {
  return CANONICAL_HEADERS.map((h) => csvEscape(row[h] ?? '')).join(',');
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function parseInput(input: unknown): { slug: string } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_commit input', details: result.error.issues }),
    );
  }
  return result.data;
}

export function importCommitConfig(): Record<string, unknown> {
  return {
    title: 'import_commit',
    description:
      'CONFIRMATION-GATED. Commits the import described in <slug>: runs the existing import pipeline in a single SQL transaction, backfills FX, writes result.json.',
    inputSchema: ImportCommitInputShape,
    annotations: {
      destructiveHint: true,
      requireConfirmation: true,
    },
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importCommitHandler(deps: ImportCommitDeps): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_COMMIT_NAME,
      async () => {
        const result = await importCommitExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportCommitTool(server: JimMcpServer, deps: ImportCommitDeps): void {
  server.registerTool(
    IMPORT_COMMIT_NAME,
    importCommitConfig(),
    importCommitHandler(deps) as (...args: unknown[]) => unknown,
  );
}
