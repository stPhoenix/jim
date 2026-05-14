import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { parseCsvLenient } from '@/csv/parseLenient';
import { csvRowSchema, type CsvRow } from '@/csv/schema';
import { applyMapping } from '@/import/applyMapping';
import { computeTxnId } from '@/transactions/computeTxnId';
import { csvParseFailed, invalidInput, mappingInvalid, workdirMissing } from '@/mcp/errors';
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

export const IMPORT_DRY_RUN_NAME = 'import_dry_run';

export const ImportDryRunInputShape = {
  slug: z.string().min(1),
} as const;

const InputSchema = z.object(ImportDryRunInputShape);

export interface DryRunInvalidRow {
  readonly rowIndex: number;
  readonly field: string;
  readonly reason: string;
}

export interface DryRunDupRow {
  readonly rowIndex: number;
  readonly txnId: string;
  readonly existingId: string;
}

export interface FxBackfillEntry {
  readonly currency: string;
  readonly missingDates: readonly string[];
  readonly status: 'ok' | 'pending' | 'failed';
}

export interface DryRunReport {
  readonly slug: string;
  readonly totalRows: number;
  readonly validRows: number;
  readonly invalidRows: readonly DryRunInvalidRow[];
  readonly dupRows: readonly DryRunDupRow[];
  readonly newCategories: readonly string[];
  readonly newAccounts: readonly string[];
  readonly fxBackfill: readonly FxBackfillEntry[];
  readonly warnings: readonly string[];
}

export interface DryRunDedupIndex {
  readonly accountIdByName: ReadonlyMap<string, string>;
  readonly txnByHash: ReadonlyMap<string, string>;
}

export interface ImportDryRunDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
  readonly categoriesExisting: () => Promise<readonly string[]>;
  readonly buildDedupIndex: () => Promise<DryRunDedupIndex>;
  readonly fxReachable: () => Promise<boolean>;
  readonly fxRateExists: (date: string, currency: string) => Promise<boolean>;
  readonly clock?: () => Date;
}

export async function importDryRunExec(
  deps: ImportDryRunDeps,
  input: { slug: string },
): Promise<DryRunReport> {
  const clock = deps.clock ?? (() => new Date());
  const workdir = workdirVaultRel(input.slug);
  if (!(await deps.fs.exists(workdir))) {
    throw new McpFsError(workdirMissing({ details: { slug: input.slug } }));
  }
  try {
    return await runDryRun(deps, input, workdir, clock);
  } catch (error) {
    await recordDecisionFromError(deps.fs, input.slug, 'dryrun', error, clock());
    throw error;
  }
}

async function runDryRun(
  deps: ImportDryRunDeps,
  input: { slug: string },
  workdir: string,
  clock: () => Date,
): Promise<DryRunReport> {
  // state.csvPath is kept as audit only; the source of truth after import_create_workdir is
  // <workdir>/source.csv (heal tools only ever rewrite that copy).
  await readState(deps.fs, input.slug);
  const mapping = await loadMapping(deps.fs, workdir);
  const classifications = await loadClassifications(deps.fs, workdir);
  const csvText = await deps.fs.read(`${workdir}/source.csv`);
  const rawRows = parseSourceCsv(csvText);
  const remapped = rawRows.map((raw, idx) => applyMapping(raw, mapping, idx, classifications));

  const { invalidRows, validated } = partitionValidated(remapped);

  const dedup = await deps.buildDedupIndex();
  const existingCategories = new Set<string>(await deps.categoriesExisting());
  const dedupScan = scanDedupAndAccounts(validated, dedup);
  const newCategoriesSet = collectNewCategories(validated, classifications, existingCategories);

  const fxReachable = await deps.fxReachable();
  const { fxBackfill, warnings } = await buildFxBackfillReport(
    deps,
    dedupScan.dateCurrencyByCurrency,
    fxReachable,
  );

  const report: DryRunReport = {
    slug: input.slug,
    totalRows: rawRows.length,
    validRows: validated.length,
    invalidRows,
    dupRows: dedupScan.dupRows,
    newCategories: Array.from(newCategoriesSet).sort((a, b) => a.localeCompare(b)),
    newAccounts: Array.from(dedupScan.newAccountsSet).sort((a, b) => a.localeCompare(b)),
    fxBackfill,
    warnings,
  };

  await writeStructured({
    fs: deps.fs,
    workdirVaultRel: workdir,
    filename: 'dryrun-report.json',
    data: report,
  });
  const now = clock();
  await writeState(deps.fs, input.slug, { phase: 'dryrun' }, now);
  const fxStatus = summariseFxStatus(report.fxBackfill);
  await appendDecision(deps.fs, input.slug, {
    phase: 'dryrun',
    message: `done: total=${report.totalRows}, valid=${report.validRows}, invalid=${report.invalidRows.length}, dup=${report.dupRows.length}, newAccounts=${report.newAccounts.length}, fx=${fxStatus}`,
    now,
  });
  return report;
}

function partitionValidated(
  remapped: ReadonlyArray<{
    rowIndex: number;
    mapped: Record<string, string> | null;
    mapError: { field: string; reason: string } | null;
  }>,
): { invalidRows: DryRunInvalidRow[]; validated: Array<{ rowIndex: number; row: CsvRow }> } {
  const invalidRows: DryRunInvalidRow[] = [];
  const validated: Array<{ rowIndex: number; row: CsvRow }> = [];
  for (const { rowIndex, mapped, mapError } of remapped) {
    if (mapError) {
      invalidRows.push({ rowIndex, field: mapError.field, reason: mapError.reason });
      continue;
    }
    const result = csvRowSchema.safeParse(mapped);
    if (!result.success) {
      for (const issue of result.error.issues) {
        invalidRows.push({
          rowIndex,
          field: issue.path.join('.') || '(row)',
          reason: issue.message,
        });
      }
      continue;
    }
    validated.push({ rowIndex, row: result.data });
  }
  return { invalidRows, validated };
}

interface DedupScanResult {
  dupRows: DryRunDupRow[];
  newAccountsSet: Set<string>;
  dateCurrencyByCurrency: Map<string, Set<string>>;
}

function scanDedupAndAccounts(
  validated: ReadonlyArray<{ rowIndex: number; row: CsvRow }>,
  dedup: DryRunDedupIndex,
): DedupScanResult {
  const dupRows: DryRunDupRow[] = [];
  const newAccountsSet = new Set<string>();
  const dateCurrencyByCurrency = new Map<string, Set<string>>();
  for (const { rowIndex, row } of validated) {
    const accountId = dedup.accountIdByName.get(row.account);
    if (accountId === undefined) {
      newAccountsSet.add(row.account);
    } else {
      const txnId = computeTxnId({
        date: row.date,
        original_amount: row.amount,
        original_currency: row.currency,
        description: row.description,
        account_id: accountId,
      });
      const existingId = dedup.txnByHash.get(txnId);
      if (existingId !== undefined) {
        dupRows.push({ rowIndex, txnId, existingId });
      }
    }
    let bucket = dateCurrencyByCurrency.get(row.currency);
    if (!bucket) {
      bucket = new Set();
      dateCurrencyByCurrency.set(row.currency, bucket);
    }
    bucket.add(row.date);
  }
  return { dupRows, newAccountsSet, dateCurrencyByCurrency };
}

function collectNewCategories(
  validated: ReadonlyArray<{ row: CsvRow }>,
  classifications: ReadonlyMap<number, Classification>,
  existingCategories: ReadonlySet<string>,
): Set<string> {
  const out = new Set<string>();
  for (const c of classifications.values()) {
    if (!existingCategories.has(c.category)) out.add(c.category);
  }
  for (const { row } of validated) {
    if (!existingCategories.has(row.category)) out.add(row.category);
  }
  return out;
}

async function buildFxBackfillReport(
  deps: ImportDryRunDeps,
  dateCurrencyByCurrency: ReadonlyMap<string, ReadonlySet<string>>,
  fxReachable: boolean,
): Promise<{ fxBackfill: FxBackfillEntry[]; warnings: string[] }> {
  const fxBackfill: FxBackfillEntry[] = [];
  const warnings: string[] = [];
  const sortedCurrencies = Array.from(dateCurrencyByCurrency.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  for (const [currency, dates] of sortedCurrencies) {
    const missingDates: string[] = [];
    for (const date of Array.from(dates).sort((a, b) => a.localeCompare(b))) {
      if (!(await deps.fxRateExists(date, currency))) missingDates.push(date);
    }
    if (missingDates.length === 0) {
      fxBackfill.push({ currency, missingDates: [], status: 'ok' });
      continue;
    }
    fxBackfill.push({
      currency,
      missingDates,
      status: fxReachable ? 'pending' : 'failed',
    });
  }
  if (!fxReachable) {
    warnings.push('Frankfurter FX provider unreachable; commit will retry FX backfill.');
  }
  return { fxBackfill, warnings };
}

function summariseFxStatus(entries: readonly FxBackfillEntry[]): 'ok' | 'partial' | 'failed' {
  if (entries.length === 0) return 'ok';
  let hasPending = false;
  for (const entry of entries) {
    if (entry.status === 'failed') return 'failed';
    if (entry.status === 'pending') hasPending = true;
  }
  return hasPending ? 'partial' : 'ok';
}

export async function loadMapping(fs: FileAdapterLike, workdir: string): Promise<ImportMapping> {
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
  const result = ImportMappingSchema.safeParse(parsed);
  if (!result.success) {
    throw new McpFsError(
      mappingInvalid({ hint: 'mapping.json schema invalid', details: result.error.issues }),
    );
  }
  return result.data;
}

export async function loadClassifications(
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

export function parseSourceCsv(text: string): Array<Record<string, string>> {
  const parsed = parseCsvLenient(text);
  if (!parsed.ok) {
    const idx = parsed.details.mismatchRowIndex;
    const hint =
      idx >= 0
        ? `csv parse failed at row ${idx}: ${parsed.hint}. Fix with csv_drop_rows({rowIndices:[${idx}]}) or csv_set_cells, then re-run import_dry_run.`
        : parsed.hint;
    throw new McpFsError(csvParseFailed({ hint, details: parsed.details }));
  }
  return parsed.rows;
}

function parseInput(input: unknown): { slug: string } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_dry_run input', details: result.error.issues }),
    );
  }
  return result.data;
}

export function importDryRunConfig(): Record<string, unknown> {
  return {
    title: 'import_dry_run',
    description:
      'Simulates the commit: validates rows via csvRowSchema, dedup-checks, FX reachability + missing-rate probe (no DB write). Persists dryrun-report.json.',
    inputSchema: ImportDryRunInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importDryRunHandler(deps: ImportDryRunDeps): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_DRY_RUN_NAME,
      async () => {
        const result = await importDryRunExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportDryRunTool(server: JimMcpServer, deps: ImportDryRunDeps): void {
  server.registerTool(
    IMPORT_DRY_RUN_NAME,
    importDryRunConfig(),
    importDryRunHandler(deps) as (...args: unknown[]) => unknown,
  );
}
