import { parse as parseDate } from 'date-fns';
import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { parseCsvLenient } from '@/csv/parseLenient';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';
import {
  McpFsError,
  appendDecision,
  recordDecisionFromError,
  resolveCsvPath,
  workdirVaultRel,
  writeStructured,
  type ResolvedCsvPath,
} from '@/mcp/workdir';
import { csvParseFailed, invalidInput } from '@/mcp/errors';
import type {
  ColumnProfile,
  ColumnTypeGuess,
  CsvDelimiter,
  CsvEncoding,
  CsvProfile,
  MappingFieldConfidence,
  MappingReadiness,
  SuggestedDrop,
  SuggestedMapping,
  SuggestedMappingFields,
} from '@/mcp/types';
import { fuzzyMatch } from '@/util/fuzzyMatch';

export const CSV_INSPECT_NAME = 'csv_inspect';

export const CsvInspectInputShape = {
  csvPath: z.string().min(1),
  slug: z.string().min(1).optional(),
} as const;

export const CsvInspectInputSchema = z.object(CsvInspectInputShape);

export interface CsvInspectDeps {
  readonly fs: FileAdapterLike;
  readonly readText: (resolved: ResolvedCsvPath) => Promise<string>;
  readonly mcpLog: McpLog;
  readonly clock?: () => Date;
}

export interface CsvInspectInput {
  readonly csvPath: string;
  readonly slug?: string;
}

export const DATE_FORMAT_CANDIDATES = [
  'yyyy-MM-dd',
  'yyyy/MM/dd',
  'dd/MM/yyyy',
  'MM/dd/yyyy',
  'dd-MM-yyyy',
  'MM-dd-yyyy',
  'dd.MM.yyyy',
  'yyyy-MM-dd HH:mm:ss',
  'yyyy-MM-dd"T"HH:mm:ss',
  'yyyy-MM-dd"T"HH:mm:ssXXX',
] as const;

export const CURRENCY_WHITELIST = new Set([
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CHF',
  'CAD',
  'AUD',
  'NZD',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
  'CZK',
  'HUF',
  'RON',
  'BGN',
  'TRY',
  'UAH',
  'RUB',
  'CNY',
  'HKD',
  'SGD',
  'INR',
  'BRL',
  'MXN',
  'ZAR',
  'AED',
  'SAR',
  'ILS',
  'KRW',
  'TWD',
]);

const DATE_FORMAT_MATCH_RATIO_MIN = 0.8;
const DISTINCT_SAMPLE_VALUES_CAP = 20;
const SAMPLE_ROWS_FIRST_N = 5;
const SAMPLE_ROWS_LAST_N = 5;
const SAMPLE_ROWS_RANDOM_N = 5;

export async function csvInspectExec(
  deps: CsvInspectDeps,
  input: CsvInspectInput,
): Promise<CsvProfile> {
  const clock = deps.clock ?? (() => new Date());
  try {
    return await runCsvInspect(deps, input);
  } catch (error) {
    if (input.slug !== undefined) {
      await recordDecisionFromError(deps.fs, input.slug, 'inspect', error, clock());
    }
    throw error;
  }
}

async function runCsvInspect(deps: CsvInspectDeps, input: CsvInspectInput): Promise<CsvProfile> {
  const clock = deps.clock ?? (() => new Date());
  const resolved = resolveCsvPath(input.csvPath);
  const text = await deps.readText(resolved);
  const encoding = detectEncoding(text);
  const delimiter = detectDelimiter(text);
  const parsed = parseCsvLenient(text, { delimiter });
  if (!parsed.ok) {
    throw new McpFsError(csvParseFailed({ hint: parsed.hint, details: parsed.details }));
  }
  const rows = parsed.rows;
  const headers = parsed.headers;
  const perColumn = buildPerColumn(headers, rows);
  const suggestion = suggestMapping(headers, perColumn);
  const profile: CsvProfile = {
    csvPath: resolved.original,
    headers,
    rowCount: rows.length,
    delimiter,
    encoding,
    sampleRows: pickSampleRows(rows, hashSeed(headers, rows.length)),
    perColumn,
    warnings: parsed.warnings,
    suggestedMapping: suggestion.suggestedMapping,
    suggestedDrops: suggestion.suggestedDrops,
    mappingConfidence: suggestion.mappingConfidence,
    mappingReadiness: suggestion.mappingReadiness,
  };
  if (input.slug !== undefined) {
    await writeStructured({
      fs: deps.fs,
      workdirVaultRel: workdirVaultRel(input.slug),
      filename: 'profile.json',
      data: profile,
    });
    const topDateFormat = pickTopDateFormat(profile);
    const warningsSuffix =
      profile.warnings.length > 0 ? `, warnings=${profile.warnings.join('; ')}` : '';
    await appendDecision(deps.fs, input.slug, {
      phase: 'inspect',
      message: `done: headers=${profile.headers.length}, rows=${profile.rowCount}, delimiter=${profile.delimiter === '\t' ? 'tab' : profile.delimiter}, encoding=${profile.encoding}${topDateFormat ? `, dateFormat=${topDateFormat}` : ''}${warningsSuffix}`,
      now: clock(),
    });
  }
  return profile;
}

function pickTopDateFormat(profile: CsvProfile): string | null {
  for (const col of Object.values(profile.perColumn)) {
    const top = col.dateFormatCandidates?.[0];
    if (top) return top;
  }
  return null;
}

export function detectEncoding(text: string): CsvEncoding {
  if (text.length === 0) return 'unknown';
  if (text.charCodeAt(0) === 0xfeff) return 'utf-8';
  if (
    text.length >= 2 &&
    ((text.charCodeAt(0) === 0xff && text.charCodeAt(1) === 0xfe) ||
      (text.charCodeAt(0) === 0xfe && text.charCodeAt(1) === 0xff))
  ) {
    return 'utf-16';
  }
  return 'utf-8';
}

export function detectDelimiter(text: string): CsvDelimiter {
  const sample = text.split(/\r?\n/, 5).join('\n');
  const counts: Record<CsvDelimiter, number> = {
    ',': (sample.match(/,/g) ?? []).length,
    ';': (sample.match(/;/g) ?? []).length,
    '\t': (sample.match(/\t/g) ?? []).length,
    '|': (sample.match(/\|/g) ?? []).length,
  };
  let best: CsvDelimiter = ',';
  let bestCount = counts[','];
  for (const d of [';', '\t', '|'] as CsvDelimiter[]) {
    if (counts[d] > bestCount) {
      best = d;
      bestCount = counts[d];
    }
  }
  return best;
}

function buildPerColumn(
  headers: readonly string[],
  rows: ReadonlyArray<Record<string, string>>,
): Record<string, ColumnProfile> {
  const out: Record<string, ColumnProfile> = {};
  for (const header of headers) {
    const values = rows.map((r) => (r[header] ?? '').trim());
    out[header] = profileColumn(values);
  }
  return out;
}

function profileColumn(values: readonly string[]): ColumnProfile {
  const total = values.length;
  const nonEmpty: string[] = [];
  for (const v of values) if (v !== '') nonEmpty.push(v);
  const emptyRatio = total === 0 ? 0 : (total - nonEmpty.length) / total;
  const dateFormatCandidates = rankDateFormats(nonEmpty);
  const numericInfo = analyzeNumeric(nonEmpty);
  const currencyHints = detectCurrencyHints(nonEmpty);
  const distinct = pickDistinctSample(values);
  const typeGuess: ColumnTypeGuess =
    dateFormatCandidates.length > 0
      ? 'date'
      : numericInfo.ratio >= 0.8
        ? 'number'
        : numericInfo.ratio > 0
          ? 'mixed'
          : 'string';
  return {
    typeGuess,
    dateFormatCandidates,
    numericSign: numericInfo.sign,
    currencyHints,
    emptyRatio,
    distinctSampleValues: distinct,
  };
}

function rankDateFormats(values: readonly string[]): string[] {
  if (values.length === 0) return [];
  const reference = new Date(2000, 0, 1);
  const ranked: Array<{ fmt: string; ratio: number }> = [];
  for (const fmt of DATE_FORMAT_CANDIDATES) {
    let matches = 0;
    for (const v of values) {
      try {
        const parsed = parseDate(v, fmt, reference);
        if (!Number.isNaN(parsed.getTime())) matches++;
      } catch {
        // ignore parse errors
      }
    }
    const ratio = matches / values.length;
    if (ratio >= DATE_FORMAT_MATCH_RATIO_MIN) ranked.push({ fmt, ratio });
  }
  ranked.sort((a, b) => b.ratio - a.ratio);
  return ranked.map((r) => r.fmt);
}

function analyzeNumeric(values: readonly string[]): {
  ratio: number;
  sign: 'positive' | 'negative' | 'mixed' | 'none';
} {
  if (values.length === 0) return { ratio: 0, sign: 'none' };
  let numeric = 0;
  let pos = 0;
  let neg = 0;
  for (const v of values) {
    const cleaned = v.replace(/[\s,]/g, '').replace(',', '.');
    const n = Number(cleaned);
    if (Number.isFinite(n) && /^-?\d+(\.\d+)?$/.test(cleaned)) {
      numeric++;
      if (n > 0) pos++;
      else if (n < 0) neg++;
    }
  }
  const ratio = numeric / values.length;
  let sign: 'positive' | 'negative' | 'mixed' | 'none';
  if (numeric === 0) sign = 'none';
  else if (pos > 0 && neg > 0) sign = 'mixed';
  else if (neg > 0) sign = 'negative';
  else if (pos > 0) sign = 'positive';
  else sign = 'none';
  return { ratio, sign };
}

function detectCurrencyHints(values: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const v of values) {
    const matches = v.match(/\b[A-Z]{3}\b/g);
    if (!matches) continue;
    for (const m of matches) {
      if (CURRENCY_WHITELIST.has(m)) seen.add(m);
    }
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

type SuggestField = 'date' | 'description' | 'amount' | 'credit' | 'debit' | 'currency' | 'account';

const FIELD_SYNONYMS: Readonly<Record<SuggestField, readonly string[]>> = {
  date: ['date', 'transaction date', 'posted date', 'txn date', 'trans date', 'trade date', 'when'],
  description: [
    'description',
    'merchant',
    'payee',
    'narrative',
    'memo',
    'details',
    'note',
    'transaction',
  ],
  amount: ['amount', 'value', 'sum', 'transaction amount', 'cad', 'usd', 'eur', 'gbp'],
  credit: ['credit', 'deposit', 'income', 'inflow', 'money in', 'paid in'],
  debit: ['debit', 'withdrawal', 'expense', 'outflow', 'money out', 'paid out'],
  currency: ['currency', 'ccy', 'curr', 'iso currency'],
  account: ['account', 'account type', 'account name'],
};

const SUGGESTED_DROP_EMPTY_RATIO = 0.95;
const HIGH_CONFIDENCE_SCORE = 1000;
const MEDIUM_CONFIDENCE_SCORE = 50;
const MIN_PICK_SCORE = 50;

function scoreHeader(header: string, synonyms: readonly string[]): number {
  let best = 0;
  for (const syn of synonyms) {
    const r = fuzzyMatch(syn, header);
    if (r.score > best) best = r.score;
  }
  return best;
}

function typeMatches(field: SuggestField, profile: ColumnProfile): boolean {
  switch (field) {
    case 'date':
      return profile.typeGuess === 'date' && profile.dateFormatCandidates.length > 0;
    case 'amount':
    case 'credit':
    case 'debit':
      return profile.typeGuess === 'number' || profile.typeGuess === 'mixed';
    case 'currency':
      return profile.typeGuess === 'string' || profile.currencyHints.length > 0;
    case 'description':
    case 'account':
      return profile.typeGuess === 'string' || profile.typeGuess === 'mixed';
    default:
      return false;
  }
}

function confidenceFor(score: number, typeOk: boolean): MappingFieldConfidence {
  if (score >= HIGH_CONFIDENCE_SCORE && typeOk) return 'high';
  if (score >= MEDIUM_CONFIDENCE_SCORE && typeOk) return 'medium';
  if (score > 0 && typeOk) return 'low';
  if (score >= MEDIUM_CONFIDENCE_SCORE) return 'low';
  return 'none';
}

function pickField(
  field: SuggestField,
  headers: readonly string[],
  perColumn: Readonly<Record<string, ColumnProfile>>,
  taken: ReadonlySet<string>,
): { header: string; confidence: MappingFieldConfidence } | null {
  const syns = FIELD_SYNONYMS[field];
  let best: { header: string; score: number; typeOk: boolean } | null = null;
  for (const header of headers) {
    if (taken.has(header)) continue;
    const profile = perColumn[header];
    if (!profile) continue;
    const score = scoreHeader(header, syns);
    if (score < MIN_PICK_SCORE) continue;
    const typeOk = typeMatches(field, profile);
    if (!best || score > best.score || (score === best.score && typeOk && !best.typeOk)) {
      best = { header, score, typeOk };
    }
  }
  if (!best) return null;
  const confidence = confidenceFor(best.score, best.typeOk);
  if (confidence === 'none') return null;
  return { header: best.header, confidence };
}

function currencyFromAmountHeader(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const m = header.toUpperCase().match(/\b([A-Z]{3})\b/);
  if (m && CURRENCY_WHITELIST.has(m[1]!)) return m[1];
  return undefined;
}

function pickDefaultCurrency(
  perColumn: Readonly<Record<string, ColumnProfile>>,
  amountHeader: string | undefined,
): string | undefined {
  const counts = new Map<string, number>();
  for (const profile of Object.values(perColumn)) {
    for (const c of profile.currencyHints) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  if (counts.size === 1) return [...counts.keys()][0];
  if (counts.size > 1) {
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    if (sorted[0]![1] > (sorted[1]?.[1] ?? 0)) return sorted[0]![0];
  }
  return currencyFromAmountHeader(amountHeader);
}

export function suggestMapping(
  headers: readonly string[],
  perColumn: Readonly<Record<string, ColumnProfile>>,
): {
  suggestedMapping: SuggestedMapping;
  suggestedDrops: SuggestedDrop[];
  mappingConfidence: Record<string, MappingFieldConfidence>;
  mappingReadiness: MappingReadiness;
} {
  const taken = new Set<string>();
  const confidence: Record<string, MappingFieldConfidence> = {
    date: 'none',
    description: 'none',
    amount: 'none',
    credit: 'none',
    debit: 'none',
    currency: 'none',
    account: 'none',
  };
  const fields: Mutable<SuggestedMappingFields> = {};

  assignField('date', fields, confidence, taken, pickField('date', headers, perColumn, taken));

  const amountInfo = chooseAmountFields(headers, perColumn, taken, fields, confidence);

  for (const key of ['description', 'currency', 'account'] as const) {
    assignField(key, fields, confidence, taken, pickField(key, headers, perColumn, taken));
  }

  const dateFormat = fields.date ? perColumn[fields.date]?.dateFormatCandidates[0] : undefined;
  const defaultCurrency = pickDefaultCurrency(perColumn, fields.amount);

  const suggestedMapping: Mutable<SuggestedMapping> = { csvFields: fields };
  if (dateFormat !== undefined) suggestedMapping.dateFormat = dateFormat;
  if (amountInfo.amountSign !== undefined) suggestedMapping.amountSign = amountInfo.amountSign;
  if (amountInfo.splitCredit !== undefined) suggestedMapping.splitCredit = amountInfo.splitCredit;
  if (defaultCurrency !== undefined) suggestedMapping.defaultCurrency = defaultCurrency;

  const suggestedDrops = collectSuggestedDrops(headers, perColumn, taken);
  const mappingReadiness = computeReadiness(confidence, amountInfo.amountSign, dateFormat);

  return { suggestedMapping, suggestedDrops, mappingConfidence: confidence, mappingReadiness };
}

type AssignableField =
  | 'date'
  | 'description'
  | 'amount'
  | 'currency'
  | 'account'
  | 'credit'
  | 'debit';

function assignField(
  key: AssignableField,
  fields: Mutable<SuggestedMappingFields>,
  confidence: Record<string, MappingFieldConfidence>,
  taken: Set<string>,
  pick: { header: string; confidence: MappingFieldConfidence } | null,
): void {
  if (!pick) return;
  fields[key] = pick.header;
  confidence[key] = pick.confidence;
  taken.add(pick.header);
}

interface AmountChoice {
  amountSign: SuggestedMapping['amountSign'];
  splitCredit: { credit: string; debit: string } | undefined;
}

function chooseAmountFields(
  headers: readonly string[],
  perColumn: Readonly<Record<string, ColumnProfile>>,
  taken: Set<string>,
  fields: Mutable<SuggestedMappingFields>,
  confidence: Record<string, MappingFieldConfidence>,
): AmountChoice {
  const creditPick = pickField('credit', headers, perColumn, taken);
  const debitPick = pickField('debit', headers, perColumn, taken);
  const bothSplit =
    creditPick &&
    debitPick &&
    creditPick.confidence !== 'none' &&
    debitPick.confidence !== 'none' &&
    creditPick.confidence !== 'low' &&
    debitPick.confidence !== 'low';
  if (bothSplit) {
    assignField('credit', fields, confidence, taken, creditPick);
    assignField('debit', fields, confidence, taken, debitPick);
    return {
      amountSign: 'split-credit-debit',
      splitCredit: { credit: creditPick!.header, debit: debitPick!.header },
    };
  }
  const amountPick = pickField('amount', headers, perColumn, taken);
  if (!amountPick) return { amountSign: undefined, splitCredit: undefined };
  assignField('amount', fields, confidence, taken, amountPick);
  const profile = perColumn[amountPick.header];
  if (!profile) return { amountSign: undefined, splitCredit: undefined };
  if (profile.numericSign === 'negative' || profile.numericSign === 'mixed') {
    return { amountSign: 'as-is', splitCredit: undefined };
  }
  if (profile.numericSign === 'positive') {
    if (confidence.amount === 'high') confidence.amount = 'medium';
    return { amountSign: 'as-is', splitCredit: undefined };
  }
  return { amountSign: undefined, splitCredit: undefined };
}

function collectSuggestedDrops(
  headers: readonly string[],
  perColumn: Readonly<Record<string, ColumnProfile>>,
  taken: ReadonlySet<string>,
): SuggestedDrop[] {
  const out: SuggestedDrop[] = [];
  for (let i = 0; i < headers.length; i++) {
    const header = headers[i]!;
    const profile = perColumn[header];
    if (!profile) continue;
    if (profile.emptyRatio > SUGGESTED_DROP_EMPTY_RATIO && !taken.has(header)) {
      out.push({
        columnIndex: i,
        header,
        reason: `empty-ratio=${profile.emptyRatio.toFixed(2)}`,
      });
    }
  }
  return out;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function computeReadiness(
  c: Readonly<Record<string, MappingFieldConfidence>>,
  amountSign: SuggestedMapping['amountSign'],
  dateFormat: string | undefined,
): MappingReadiness {
  const dateOk = c.date === 'high' || c.date === 'medium';
  const descOk = c.description === 'high' || c.description === 'medium';
  const amountOk =
    amountSign === 'split-credit-debit'
      ? (c.credit === 'high' || c.credit === 'medium') &&
        (c.debit === 'high' || c.debit === 'medium')
      : c.amount === 'high' || c.amount === 'medium';
  if (dateOk && descOk && amountOk && dateFormat) return 'ready';
  const hasAnyAmount =
    amountSign === 'split-credit-debit'
      ? c.credit !== 'none' && c.debit !== 'none'
      : c.amount !== 'none';
  if (c.date !== 'none' && c.description !== 'none' && hasAnyAmount && dateFormat) {
    return 'needs-review';
  }
  return 'incomplete';
}

function pickDistinctSample(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (v === '' || seen.has(v)) continue;
    seen.add(v);
    out.push(v);
    if (out.length >= DISTINCT_SAMPLE_VALUES_CAP) break;
  }
  return out;
}

function pickSampleRows(
  rows: ReadonlyArray<Record<string, string>>,
  seed: number,
): Array<Record<string, string>> {
  if (rows.length === 0) return [];
  const first = rows.slice(0, SAMPLE_ROWS_FIRST_N);
  const last = rows.slice(Math.max(rows.length - SAMPLE_ROWS_LAST_N, SAMPLE_ROWS_FIRST_N));
  const middle = rows.slice(SAMPLE_ROWS_FIRST_N, rows.length - SAMPLE_ROWS_LAST_N);
  const rng = mulberry32(seed);
  const picks = new Set<number>();
  for (let i = 0; i < SAMPLE_ROWS_RANDOM_N && middle.length > 0; i++) {
    let idx = Math.floor(rng() * middle.length);
    if (picks.has(idx)) {
      idx = (idx + 1) % middle.length;
    }
    picks.add(idx);
    if (picks.size >= middle.length) break;
  }
  const sampled = Array.from(picks)
    .sort((a, b) => a - b)
    .map((i) => middle[i]!);
  return [...first, ...sampled, ...last];
}

function hashSeed(headers: readonly string[], rowCount: number): number {
  let h = 2166136261 >>> 0;
  const s = headers.join('|') + `|${rowCount}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function csvInspectConfig(): Record<string, unknown> {
  return {
    title: 'csv_inspect',
    description:
      'Profiles a CSV file (absolute filesystem path or vault-relative): headers, perColumn type / date / currency / sign / empty-ratio heuristics, sampleRows, deterministic.',
    inputSchema: CsvInspectInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function csvInspectHandler(deps: CsvInspectDeps): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      CSV_INSPECT_NAME,
      async () => {
        const result = await csvInspectExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

function parseInput(input: unknown): CsvInspectInput {
  const result = CsvInspectInputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({
        hint: 'csv_inspect expects { csvPath, slug? }',
        details: result.error.issues,
      }),
    );
  }
  return result.data;
}

export function registerCsvInspectTool(server: JimMcpServer, deps: CsvInspectDeps): void {
  server.registerTool(
    CSV_INSPECT_NAME,
    csvInspectConfig(),
    csvInspectHandler(deps) as (...args: unknown[]) => unknown,
  );
}
