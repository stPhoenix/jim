import Papa from 'papaparse';
import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { parseCsvLenient } from '@/csv/parseLenient';
import { csvParseFailed, invalidInput, phaseMismatch, workdirMissing } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import { ClassificationSchema, type Classification, type ImportPhase } from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import type { CsvDelimiter } from '@/mcp/types';
import {
  McpFsError,
  appendDecision,
  readState,
  recordDecisionFromError,
  workdirVaultRel,
  writeState,
  writeStructured,
  writeTwoStructured,
} from '@/mcp/workdir';

export const CSV_NORMALIZE_ENCODING_NAME = 'csv_normalize_encoding';
export const CSV_CHANGE_DELIMITER_NAME = 'csv_change_delimiter';
export const CSV_RENAME_HEADERS_NAME = 'csv_rename_headers';
export const CSV_DROP_ROWS_NAME = 'csv_drop_rows';
export const CSV_DROP_COLUMNS_NAME = 'csv_drop_columns';
export const CSV_SET_CELLS_NAME = 'csv_set_cells';

const HEAL_BLOCKED_PHASES: ReadonlySet<ImportPhase> = new Set(['commit', 'done']);
const BOM = '﻿';

export interface CsvHealDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
  readonly clock?: () => Date;
}

interface HealContext {
  readonly slug: string;
  readonly workdir: string;
  readonly sourcePath: string;
  readonly text: string;
}

async function loadHealContext(deps: CsvHealDeps, slug: string): Promise<HealContext> {
  const workdir = workdirVaultRel(slug);
  if (!(await deps.fs.exists(workdir))) {
    throw new McpFsError(workdirMissing({ details: { slug } }));
  }
  const state = await readState(deps.fs, slug);
  if (HEAL_BLOCKED_PHASES.has(state.phase)) {
    throw new McpFsError(
      phaseMismatch({
        hint: `csv heal refused: phase ${state.phase} forbids edits`,
        details: { slug, phase: state.phase },
      }),
    );
  }
  const sourcePath = `${workdir}/source.csv`;
  if (!(await deps.fs.exists(sourcePath))) {
    throw new McpFsError(
      invalidInput({
        hint: 'source.csv missing — re-run import_create_workdir',
        details: { slug, sourcePath },
      }),
    );
  }
  const text = await deps.fs.read(sourcePath);
  return { slug, workdir, sourcePath, text };
}

interface ParsedCsv {
  readonly headers: string[];
  readonly rows: Array<Record<string, string>>;
  readonly delimiter: CsvDelimiter;
}

function parseCsvOrThrow(text: string, delimiter?: CsvDelimiter): ParsedCsv {
  const result = parseCsvLenient(text, delimiter !== undefined ? { delimiter } : {});
  if (!result.ok) {
    throw new McpFsError(csvParseFailed({ hint: result.hint, details: result.details }));
  }
  return {
    headers: result.headers,
    rows: result.rows,
    delimiter: result.delimiter,
  };
}

interface FinaliseOptions {
  readonly deps: CsvHealDeps;
  readonly ctx: HealContext;
  readonly toolName: string;
  readonly newText: string;
  readonly classifications?: {
    readonly previous: string | null;
    readonly next: string;
  };
}

async function finaliseHeal(opts: FinaliseOptions): Promise<ParsedCsv> {
  const parsed = parseCsvOrThrow(opts.newText);
  if (opts.classifications) {
    await writeTwoStructured({
      fs: opts.deps.fs,
      workdirVaultRel: opts.ctx.workdir,
      files: [
        {
          filename: 'source.csv',
          data: opts.newText,
          previousFinal: opts.ctx.text,
        },
        {
          filename: 'classifications.jsonl',
          data: opts.classifications.next,
          previousFinal: opts.classifications.previous,
        },
      ],
    });
  } else {
    await writeStructured({
      fs: opts.deps.fs,
      workdirVaultRel: opts.ctx.workdir,
      filename: 'source.csv',
      data: opts.newText,
    });
  }
  const dryrunPath = `${opts.ctx.workdir}/dryrun-report.json`;
  if (await opts.deps.fs.exists(dryrunPath)) {
    await opts.deps.fs.remove(dryrunPath).catch(() => undefined);
  }
  const now = (opts.deps.clock ?? (() => new Date()))();
  await writeState(
    opts.deps.fs,
    opts.ctx.slug,
    { lastError: null, note: `healed: ${opts.toolName}` },
    now,
  );
  const postState = await readState(opts.deps.fs, opts.ctx.slug);
  await appendDecision(opts.deps.fs, opts.ctx.slug, {
    phase: postState.phase,
    message: `heal-done: ${opts.toolName}`,
    now,
  });
  return parsed;
}

function unparseCsv(
  headers: readonly string[],
  rows: ReadonlyArray<Record<string, string>>,
  delimiter: CsvDelimiter,
): string {
  return Papa.unparse(
    {
      fields: [...headers],
      data: rows.map((r) => headers.map((h) => r[h] ?? '')),
    },
    { delimiter, newline: '\n' },
  );
}

function trailingNewline(text: string): string {
  return text.endsWith('\n') ? text : `${text}\n`;
}

interface CsvHealResult {
  readonly ok: true;
  readonly slug: string;
  readonly rowCount: number;
  readonly headers: readonly string[];
  readonly changes: Record<string, unknown>;
}

// ─── csv_normalize_encoding ───────────────────────────────────────────────

export const CsvNormalizeEncodingInputShape = {
  slug: z.string().min(1),
} as const;

const CsvNormalizeEncodingInputSchema = z.object(CsvNormalizeEncodingInputShape);

export async function csvNormalizeEncodingExec(
  deps: CsvHealDeps,
  input: { slug: string },
): Promise<CsvHealResult> {
  const ctx = await loadHealContext(deps, input.slug);
  const hadBom = ctx.text.startsWith(BOM);
  if (!hadBom) {
    const parsed = parseCsvOrThrow(ctx.text);
    return {
      ok: true,
      slug: input.slug,
      rowCount: parsed.rows.length,
      headers: parsed.headers,
      changes: { bomStripped: false, bytesBefore: ctx.text.length, bytesAfter: ctx.text.length },
    };
  }
  const stripped = ctx.text.slice(1);
  const parsed = await finaliseHeal({
    deps,
    ctx,
    toolName: CSV_NORMALIZE_ENCODING_NAME,
    newText: stripped,
  });
  return {
    ok: true,
    slug: input.slug,
    rowCount: parsed.rows.length,
    headers: parsed.headers,
    changes: {
      bomStripped: true,
      bytesBefore: ctx.text.length,
      bytesAfter: stripped.length,
    },
  };
}

// ─── csv_change_delimiter ─────────────────────────────────────────────────

const DelimiterSchema = z.enum([',', ';', '\t', '|']);

export const CsvChangeDelimiterInputShape = {
  slug: z.string().min(1),
  to: DelimiterSchema,
} as const;

const CsvChangeDelimiterInputSchema = z.object(CsvChangeDelimiterInputShape);

export async function csvChangeDelimiterExec(
  deps: CsvHealDeps,
  input: { slug: string; to: CsvDelimiter },
): Promise<CsvHealResult> {
  const ctx = await loadHealContext(deps, input.slug);
  const parsed = parseCsvOrThrow(ctx.text);
  if (parsed.delimiter === input.to) {
    return {
      ok: true,
      slug: input.slug,
      rowCount: parsed.rows.length,
      headers: parsed.headers,
      changes: { from: parsed.delimiter, to: input.to, noop: true },
    };
  }
  const newText = trailingNewline(unparseCsv(parsed.headers, parsed.rows, input.to));
  const reparsed = await finaliseHeal({
    deps,
    ctx,
    toolName: CSV_CHANGE_DELIMITER_NAME,
    newText,
  });
  return {
    ok: true,
    slug: input.slug,
    rowCount: reparsed.rows.length,
    headers: reparsed.headers,
    changes: { from: parsed.delimiter, to: input.to, noop: false },
  };
}

// ─── csv_rename_headers ──────────────────────────────────────────────────

const RenameSchema = z.object({
  from: z.string().min(1),
  to: z.string().regex(/\S/, { message: 'rename "to" must not be empty/whitespace' }),
});

export const CsvRenameHeadersInputShape = {
  slug: z.string().min(1),
  renames: z.array(RenameSchema).min(1),
} as const;

const CsvRenameHeadersInputSchema = z.object(CsvRenameHeadersInputShape);

export async function csvRenameHeadersExec(
  deps: CsvHealDeps,
  input: { slug: string; renames: Array<{ from: string; to: string }> },
): Promise<CsvHealResult> {
  const ctx = await loadHealContext(deps, input.slug);
  const parsed = parseCsvOrThrow(ctx.text);

  const seenFrom = new Set<string>();
  const seenTo = new Set<string>();
  const unknownFrom: string[] = [];
  const dupFrom: string[] = [];
  const dupTo: string[] = [];
  for (const { from, to } of input.renames) {
    if (seenFrom.has(from)) dupFrom.push(from);
    if (seenTo.has(to)) dupTo.push(to);
    seenFrom.add(from);
    seenTo.add(to);
    if (!parsed.headers.includes(from)) unknownFrom.push(from);
  }
  if (unknownFrom.length > 0 || dupFrom.length > 0 || dupTo.length > 0) {
    throw new McpFsError(
      invalidInput({
        hint: 'rename validation failed',
        details: { unknownFrom, duplicateFrom: dupFrom, duplicateTo: dupTo },
      }),
    );
  }
  const map = new Map(input.renames.map((r) => [r.from, r.to] as const));
  const newHeaders = parsed.headers.map((h) => map.get(h) ?? h);
  if (new Set(newHeaders).size !== newHeaders.length) {
    const seen = new Set<string>();
    const collisions: string[] = [];
    for (const h of newHeaders) {
      if (seen.has(h)) collisions.push(h);
      seen.add(h);
    }
    throw new McpFsError(
      invalidInput({
        hint: 'rename would collide with an existing column',
        details: { collisions, newHeaders },
      }),
    );
  }
  const renamedRows = parsed.rows.map((r) => {
    const out: Record<string, string> = {};
    for (let i = 0; i < parsed.headers.length; i++) {
      const oldKey = parsed.headers[i]!;
      const newKey = newHeaders[i]!;
      out[newKey] = r[oldKey] ?? '';
    }
    return out;
  });
  const newText = trailingNewline(unparseCsv(newHeaders, renamedRows, parsed.delimiter));
  const reparsed = await finaliseHeal({
    deps,
    ctx,
    toolName: CSV_RENAME_HEADERS_NAME,
    newText,
  });
  return {
    ok: true,
    slug: input.slug,
    rowCount: reparsed.rows.length,
    headers: reparsed.headers,
    changes: { renamed: input.renames, headersBefore: parsed.headers, headersAfter: newHeaders },
  };
}

// ─── csv_drop_rows ────────────────────────────────────────────────────────

export const CsvDropRowsInputShape = {
  slug: z.string().min(1),
  rowIndices: z.array(z.number().int()).min(0),
} as const;

const CsvDropRowsInputSchema = z.object(CsvDropRowsInputShape);

export async function csvDropRowsExec(
  deps: CsvHealDeps,
  input: { slug: string; rowIndices: number[] },
): Promise<CsvHealResult> {
  const ctx = await loadHealContext(deps, input.slug);
  if (input.rowIndices.length === 0) {
    const parsed = parseCsvOrThrow(ctx.text);
    return {
      ok: true,
      slug: input.slug,
      rowCount: parsed.rows.length,
      headers: parsed.headers,
      changes: {
        droppedRows: [],
        droppedClassifications: 0,
        shiftedClassifications: 0,
        noop: true,
      },
    };
  }
  const parsed = parseCsvOrThrow(ctx.text);
  const negatives = input.rowIndices.filter((i) => i < 0);
  const overflows = input.rowIndices.filter((i) => i >= parsed.rows.length);
  if (negatives.length > 0 || overflows.length > 0) {
    const maxRowIndex = parsed.rows.length - 1;
    const parts: string[] = [];
    if (overflows.length > 0)
      parts.push(`[${overflows.join(',')}] exceed maxRowIndex=${maxRowIndex}`);
    if (negatives.length > 0) parts.push(`[${negatives.join(',')}] are negative`);
    throw new McpFsError(
      invalidInput({
        hint: `rowIndices out of range: ${parts.join('; ')}`,
        details: {
          negativeIndices: negatives,
          outOfRangeIndices: overflows,
          maxRowIndex,
        },
      }),
    );
  }
  const drops = new Set(input.rowIndices);
  const sortedDrops = [...drops].sort((a, b) => a - b);
  const newRows = parsed.rows.filter((_, i) => !drops.has(i));

  const shiftMap = new Map<number, number | null>();
  let dropped = 0;
  for (let i = 0; i < parsed.rows.length; i++) {
    if (drops.has(i)) {
      shiftMap.set(i, null);
      dropped++;
    } else {
      shiftMap.set(i, i - dropped);
    }
  }

  const classificationsPath = `${ctx.workdir}/classifications.jsonl`;
  const hadClassifications = await deps.fs.exists(classificationsPath);
  let previousClassificationsText: string | null = null;
  let nextClassificationsText = '';
  let droppedClassifications = 0;
  let shiftedClassifications = 0;
  if (hadClassifications) {
    previousClassificationsText = await deps.fs.read(classificationsPath);
    const surviving: Classification[] = [];
    for (const line of previousClassificationsText.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.length === 0) continue;
      let raw: unknown;
      try {
        raw = JSON.parse(trimmed);
      } catch {
        continue;
      }
      const safe = ClassificationSchema.safeParse(raw);
      if (!safe.success) continue;
      const mapped = shiftMap.get(safe.data.rowIndex);
      if (mapped === undefined) continue;
      if (mapped === null) {
        droppedClassifications++;
        continue;
      }
      if (mapped !== safe.data.rowIndex) shiftedClassifications++;
      surviving.push({ ...safe.data, rowIndex: mapped });
    }
    surviving.sort((a, b) => a.rowIndex - b.rowIndex);
    nextClassificationsText =
      surviving.map((c) => JSON.stringify(c)).join('\n') + (surviving.length > 0 ? '\n' : '');
  }

  const newCsvText = trailingNewline(unparseCsv(parsed.headers, newRows, parsed.delimiter));
  const reparsed = await finaliseHeal({
    deps,
    ctx,
    toolName: CSV_DROP_ROWS_NAME,
    newText: newCsvText,
    classifications: hadClassifications
      ? { previous: previousClassificationsText, next: nextClassificationsText }
      : undefined,
  });
  return {
    ok: true,
    slug: input.slug,
    rowCount: reparsed.rows.length,
    headers: reparsed.headers,
    changes: {
      droppedRows: sortedDrops,
      droppedClassifications,
      shiftedClassifications,
      noop: false,
    },
  };
}

// ─── csv_set_cells ────────────────────────────────────────────────────────

const CellEditSchema = z.object({
  rowIndex: z.number().int().nonnegative(),
  column: z.string().min(1),
  value: z.string(),
});

export const CsvSetCellsInputShape = {
  slug: z.string().min(1),
  edits: z.array(CellEditSchema).min(1),
} as const;

const CsvSetCellsInputSchema = z.object(CsvSetCellsInputShape);

export async function csvSetCellsExec(
  deps: CsvHealDeps,
  input: { slug: string; edits: Array<{ rowIndex: number; column: string; value: string }> },
): Promise<CsvHealResult> {
  const ctx = await loadHealContext(deps, input.slug);
  const parsed = parseCsvOrThrow(ctx.text);
  const headersSet = new Set(parsed.headers);
  const unknownColumns: string[] = [];
  const outOfRange: number[] = [];
  const dupKeys: string[] = [];
  const seenKeys = new Set<string>();
  for (const edit of input.edits) {
    if (!headersSet.has(edit.column)) unknownColumns.push(edit.column);
    if (edit.rowIndex >= parsed.rows.length) outOfRange.push(edit.rowIndex);
    const key = `${edit.rowIndex}|${edit.column}`;
    if (seenKeys.has(key)) dupKeys.push(key);
    seenKeys.add(key);
  }
  if (unknownColumns.length > 0 || outOfRange.length > 0 || dupKeys.length > 0) {
    throw new McpFsError(
      invalidInput({
        hint: 'cell edit validation failed',
        details: {
          unknownColumns,
          outOfRangeIndices: outOfRange,
          duplicateKeys: dupKeys,
          maxRowIndex: parsed.rows.length - 1,
        },
      }),
    );
  }
  const newRows = parsed.rows.map((r) => ({ ...r }));
  for (const edit of input.edits) {
    newRows[edit.rowIndex]![edit.column] = edit.value;
  }
  const newText = trailingNewline(unparseCsv(parsed.headers, newRows, parsed.delimiter));
  const reparsed = await finaliseHeal({
    deps,
    ctx,
    toolName: CSV_SET_CELLS_NAME,
    newText,
  });
  return {
    ok: true,
    slug: input.slug,
    rowCount: reparsed.rows.length,
    headers: reparsed.headers,
    changes: { edits: input.edits.length },
  };
}

// ─── csv_drop_columns ─────────────────────────────────────────────────────

export const CsvDropColumnsInputShape = {
  slug: z.string().min(1),
  columnIndices: z.array(z.number().int().nonnegative()).min(1),
} as const;

const CsvDropColumnsInputSchema = z.object(CsvDropColumnsInputShape);

export async function csvDropColumnsExec(
  deps: CsvHealDeps,
  input: { slug: string; columnIndices: number[] },
): Promise<CsvHealResult> {
  const ctx = await loadHealContext(deps, input.slug);
  const raw = Papa.parse<string[]>(ctx.text, { header: false, skipEmptyLines: 'greedy' });
  if (raw.errors.length > 0) {
    const first = raw.errors[0]!;
    const rowIdx = typeof first.row === 'number' ? first.row : -1;
    const hint =
      rowIdx >= 0
        ? `csv parse failed at row ${rowIdx}: ${first.message}. Fix with csv_drop_rows({rowIndices:[${rowIdx}]}) or csv_set_cells, then re-run csv_drop_columns.`
        : first.message;
    throw new McpFsError(
      csvParseFailed({
        hint,
        details: { row: first.row, type: first.type, code: first.code },
      }),
    );
  }
  const rows: string[][] = (raw.data ?? []).filter((r): r is string[] => Array.isArray(r));
  if (rows.length === 0) {
    throw new McpFsError(
      csvParseFailed({
        hint: 'source.csv has no parseable rows',
        details: { slug: input.slug },
      }),
    );
  }
  const maxWidth = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const dropSet = new Set(input.columnIndices);
  const sortedDrops = [...dropSet].sort((a, b) => a - b);
  const outOfRange = sortedDrops.filter((i) => i >= maxWidth);
  if (outOfRange.length > 0) {
    const maxColumnIndex = maxWidth - 1;
    throw new McpFsError(
      invalidInput({
        hint: `columnIndices out of range: [${outOfRange.join(',')}] exceed maxColumnIndex=${maxColumnIndex}`,
        details: { outOfRangeIndices: outOfRange, maxColumnIndex },
      }),
    );
  }
  const detected = (raw.meta.delimiter ?? ',') as string;
  const usedDelimiter: CsvDelimiter =
    detected === ',' || detected === ';' || detected === '\t' || detected === '|'
      ? (detected as CsvDelimiter)
      : ',';
  const droppedHeaderNames = (rows[0] ?? [])
    .filter((_, i) => dropSet.has(i))
    .filter((h) => typeof h === 'string' && h.length > 0);
  const mappingPath = `${ctx.workdir}/mapping.json`;
  const mappingAffectedHeaders = await detectMappingConflict(
    deps.fs,
    mappingPath,
    droppedHeaderNames,
  );
  const trimmedRows = rows.map((r) => r.filter((_, i) => !dropSet.has(i)));
  const newText = trailingNewline(
    Papa.unparse(trimmedRows, { delimiter: usedDelimiter, newline: '\n' }),
  );
  const reparsed = await finaliseHeal({
    deps,
    ctx,
    toolName: CSV_DROP_COLUMNS_NAME,
    newText,
  });
  let mappingInvalidated = false;
  if (mappingAffectedHeaders.length > 0) {
    await deps.fs.remove(mappingPath).catch(() => undefined);
    const now = (deps.clock ?? (() => new Date()))();
    await writeState(
      deps.fs,
      input.slug,
      { phase: 'inspect', note: 'csv_drop_columns invalidated mapping' },
      now,
    );
    await appendDecision(deps.fs, input.slug, {
      phase: 'inspect',
      message: `heal-regressed: mapping invalidated, headers=${mappingAffectedHeaders.join(',')}`,
      now,
    });
    mappingInvalidated = true;
  }
  return {
    ok: true,
    slug: input.slug,
    rowCount: reparsed.rows.length,
    headers: reparsed.headers,
    changes: {
      droppedColumns: sortedDrops,
      columnsBefore: maxWidth,
      columnsAfter: maxWidth - sortedDrops.length,
      mappingInvalidated,
      mappingHeadersAffected: mappingAffectedHeaders,
    },
  };
}

async function detectMappingConflict(
  fs: FileAdapterLike,
  mappingPath: string,
  droppedHeaders: string[],
): Promise<string[]> {
  if (droppedHeaders.length === 0) return [];
  if (!(await fs.exists(mappingPath))) return [];
  let mappingJson: unknown;
  try {
    mappingJson = JSON.parse(await fs.read(mappingPath));
  } catch {
    return [];
  }
  const referenced = collectMappingHeaders(mappingJson);
  return droppedHeaders.filter((h) => referenced.has(h));
}

function collectMappingHeaders(json: unknown): Set<string> {
  const refs = new Set<string>();
  if (!json || typeof json !== 'object') return refs;
  const m = json as Record<string, unknown>;
  const fields = m.csvFields;
  if (fields && typeof fields === 'object') {
    for (const v of Object.values(fields as Record<string, unknown>)) {
      if (typeof v === 'string' && v.length > 0) refs.add(v);
    }
  }
  const split = m.splitCredit;
  if (split && typeof split === 'object') {
    const s = split as Record<string, unknown>;
    if (typeof s.credit === 'string' && s.credit.length > 0) refs.add(s.credit);
    if (typeof s.debit === 'string' && s.debit.length > 0) refs.add(s.debit);
  }
  return refs;
}

// ─── handlers + register helpers ─────────────────────────────────────────

export function formatZodHint(label: string, issues: z.ZodIssue[]): string {
  const first = issues[0];
  if (!first) return `${label}: invalid input`;
  const path = first.path.length > 0 ? first.path.join('.') : '(root)';
  const expected = (first as { expected?: unknown }).expected;
  const received = (first as { received?: unknown }).received;
  const exp = typeof expected === 'string' ? expected : first.code;
  const got = typeof received === 'string' ? received : first.message;
  return `${label}: ${path} — expected ${exp}, got ${got}`;
}

function parseWith<T>(schema: z.ZodType<T>, input: unknown, label: string): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({
        hint: formatZodHint(label, result.error.issues),
        details: result.error.issues,
      }),
    );
  }
  return result.data;
}

function makeRegister<I>(
  name: string,
  description: string,
  shape: z.ZodRawShape,
  schema: z.ZodType<I>,
  exec: (deps: CsvHealDeps, input: I) => Promise<CsvHealResult>,
): (server: JimMcpServer, deps: CsvHealDeps) => void {
  return (server, deps) => {
    const handler = async (input: unknown): Promise<unknown> => {
      const typed = parseWith(schema, input, name);
      const slug = (typed as { slug: string }).slug;
      return withMcpLog(
        deps.mcpLog,
        name,
        async () => {
          let phaseAtEntry: ImportPhase | undefined;
          try {
            phaseAtEntry = (await readState(deps.fs, slug).catch(() => undefined))?.phase;
          } catch {
            // best-effort
          }
          try {
            const result = await exec(deps, typed);
            return {
              content: [{ type: 'text', text: JSON.stringify(result) }],
              structuredContent: result,
            };
          } catch (error) {
            const now = (deps.clock ?? (() => new Date()))();
            await recordDecisionFromError(deps.fs, slug, phaseAtEntry ?? 'init', error, now);
            throw error;
          }
        },
        { slug },
      );
    };
    server.registerTool(
      name,
      {
        title: name,
        description,
        inputSchema: shape,
        _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
      },
      handler as (...args: unknown[]) => unknown,
    );
  };
}

export const registerCsvNormalizeEncodingTool = makeRegister(
  CSV_NORMALIZE_ENCODING_NAME,
  'Strips a leading UTF-8 BOM from <workdir>/source.csv if present. No-op otherwise. UTF-16 files must be re-saved as UTF-8 outside Jim (the plugin reads bytes as UTF-8).',
  CsvNormalizeEncodingInputShape,
  CsvNormalizeEncodingInputSchema,
  csvNormalizeEncodingExec,
);

export const registerCsvChangeDelimiterTool = makeRegister(
  CSV_CHANGE_DELIMITER_NAME,
  'Re-emits <workdir>/source.csv with a new delimiter (one of , ; \\t |). Auto-quotes cells containing the new delimiter, quotes, or newlines. CRLF normalised to LF. No-op when current delimiter already matches.',
  CsvChangeDelimiterInputShape,
  CsvChangeDelimiterInputSchema,
  csvChangeDelimiterExec,
);

export const registerCsvRenameHeadersTool = makeRegister(
  CSV_RENAME_HEADERS_NAME,
  'Renames headers in <workdir>/source.csv. Rejects empty/whitespace targets, unknown sources, duplicate from/to in the batch, and any rename that would collide with another column. Preserves original column order.',
  CsvRenameHeadersInputShape,
  CsvRenameHeadersInputSchema,
  csvRenameHeadersExec,
);

export const registerCsvDropRowsTool = makeRegister(
  CSV_DROP_ROWS_NAME,
  'Drops 0-indexed data rows from <workdir>/source.csv. Auto-shifts classifications.jsonl: drops entries at dropped indices; decrements higher indices. Empty rowIndices = no-op. Atomic across both files; dryrun-report.json is deleted.',
  CsvDropRowsInputShape,
  CsvDropRowsInputSchema,
  csvDropRowsExec,
);

export const registerCsvSetCellsTool = makeRegister(
  CSV_SET_CELLS_NAME,
  'Edits individual cells in <workdir>/source.csv. Rejects unknown columns, out-of-range row indices, and duplicate (row,column) keys. Values are written verbatim; the resulting CSV must re-parse or the edit is discarded.',
  CsvSetCellsInputShape,
  CsvSetCellsInputSchema,
  csvSetCellsExec,
);

export const registerCsvDropColumnsTool = makeRegister(
  CSV_DROP_COLUMNS_NAME,
  'Drops 0-indexed columns from <workdir>/source.csv. Operates on raw text via header-less parsing — safe to call when csv_inspect throws csv-parse-failed (e.g. when header column count differs from data rows). Re-emits with the detected delimiter; the result must re-parse strictly or the rewrite is discarded.',
  CsvDropColumnsInputShape,
  CsvDropColumnsInputSchema,
  csvDropColumnsExec,
);
