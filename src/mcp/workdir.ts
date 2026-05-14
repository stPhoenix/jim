import { posix, win32 } from 'node:path';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput, pathOutOfVault, workdirMissing, type McpRpcError } from '@/mcp/errors';
import { JIM_MCP_API_VERSION } from '@/mcp/logging';
import {
  IMPORT_PHASES,
  ImportStateSchema,
  type ImportPhase,
  type ImportState,
} from '@/mcp/schemas';

export const WORKDIR_ROOT_REL = 'jim/imports';
const STATE_FILENAME = 'state.md';
const DECISIONS_FILENAME = 'decisions.md';
const PHASES_HEADING = '## Phases';
const PHASE_STATUSES = ['active', 'done', 'failed'] as const;
type PhaseStatus = (typeof PHASE_STATUSES)[number];
const SUFFIX_MAX = 32;

export interface PhaseRow {
  readonly phase: ImportPhase;
  readonly status: PhaseStatus;
  readonly note: string;
  readonly updatedAt: string;
}

interface ParsedStateDoc {
  readonly state: ImportState;
  readonly phases: readonly PhaseRow[];
  readonly trailer: string;
}

export class McpFsError extends Error {
  constructor(public readonly rpcError: McpRpcError) {
    super(rpcError.message);
    this.name = 'McpFsError';
  }
}

export type ResolvedCsvPath =
  | { readonly kind: 'absolute'; readonly abs: string; readonly original: string }
  | { readonly kind: 'vaultRel'; readonly vaultRel: string; readonly original: string };

export function workdirRoot(): string {
  return WORKDIR_ROOT_REL;
}

export function workdirVaultRel(slug: string): string {
  return `${WORKDIR_ROOT_REL}/${slug}`;
}

export function resolveCsvPath(input: string): ResolvedCsvPath {
  if (typeof input !== 'string' || input.trim().length === 0) {
    throw new McpFsError(pathOutOfVault({ details: { input, reason: 'empty' } }));
  }
  const trimmed = input.trim();
  if (trimmed.startsWith('/')) {
    return { kind: 'absolute', abs: posix.normalize(trimmed), original: trimmed };
  }
  if (/^[A-Za-z]:[\\/]/.test(trimmed)) {
    return { kind: 'absolute', abs: win32.normalize(trimmed), original: trimmed };
  }
  const slashed = trimmed.replace(/\\/g, '/');
  if (slashed.split('/').some((seg) => seg === '..')) {
    throw new McpFsError(pathOutOfVault({ details: { input, reason: 'traversal' } }));
  }
  const normalized = posix.normalize(slashed);
  if (posix.isAbsolute(normalized)) {
    throw new McpFsError(pathOutOfVault({ details: { input, reason: 'absolute' } }));
  }
  return { kind: 'vaultRel', vaultRel: normalized, original: normalized };
}

export function slugFor(csvBasenameOrPath: string, now: Date): string {
  const baseName = csvBasenameOrPath.split('/').pop() ?? csvBasenameOrPath;
  const noExt = baseName.replace(/\.csv$/i, '');
  const kebab = noExt
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, ''); // NOSONAR — anchored alternation, no overlap, O(n)
  const iso = now.toISOString();
  const stamp = `${iso.slice(0, 10)}-${iso.slice(11, 13)}${iso.slice(14, 16)}${iso.slice(17, 19)}`;
  return `${kebab.length > 0 ? kebab : 'csv'}-${stamp}`;
}

export interface CreateWorkdirOptions {
  readonly fs: FileAdapterLike;
  readonly csvPath: string;
  readonly now: Date;
  readonly slugOverride?: string;
}

export interface CreateWorkdirResult {
  readonly slug: string;
  readonly absWorkdir: string;
  readonly vaultRelWorkdir: string;
}

export async function ensureRoot(fs: FileAdapterLike): Promise<void> {
  if (!(await fs.exists(WORKDIR_ROOT_REL))) {
    await fs.mkdir(WORKDIR_ROOT_REL);
  }
}

export async function createWorkdir(opts: CreateWorkdirOptions): Promise<CreateWorkdirResult> {
  const resolved = resolveCsvPath(opts.csvPath);
  const baseSlug = opts.slugOverride ?? slugFor(resolved.original, opts.now);
  await ensureRoot(opts.fs);
  let chosen: string | null = null;
  for (let i = 1; i <= SUFFIX_MAX; i++) {
    const candidate = i === 1 ? baseSlug : `${baseSlug}-${i}`;
    const path = `${WORKDIR_ROOT_REL}/${candidate}`;
    if (!(await opts.fs.exists(path))) {
      await opts.fs.mkdir(path);
      chosen = candidate;
      break;
    }
  }
  if (chosen === null) {
    throw new McpFsError(
      invalidInput({ hint: 'workdir slug collision suffix exhausted', details: { baseSlug } }),
    );
  }
  const state: ImportState = {
    jimApiVersion: JIM_MCP_API_VERSION,
    slug: chosen,
    csvPath: resolved.original,
    workdir: workdirVaultRel(chosen),
    phase: 'init',
    startedAt: opts.now.toISOString(),
    updatedAt: opts.now.toISOString(),
  };
  await writeStateRaw(opts.fs, chosen, state);
  await writeDecisionsRaw(opts.fs, chosen, {
    csvPath: resolved.original,
    now: opts.now,
  });
  return {
    slug: chosen,
    absWorkdir: workdirVaultRel(chosen),
    vaultRelWorkdir: workdirVaultRel(chosen),
  };
}

export interface AppendDecisionOptions {
  readonly phase: ImportPhase;
  readonly message: string;
  readonly now: Date;
}

export async function appendDecision(
  fs: FileAdapterLike,
  slug: string,
  opts: AppendDecisionOptions,
): Promise<void> {
  const path = `${workdirVaultRel(slug)}/${DECISIONS_FILENAME}`;
  const line = formatDecisionLine(opts.now, opts.phase, opts.message);
  if (!(await fs.exists(path))) {
    await fs.write(path, `${decisionsHeader(slug)}\n\n${line}`);
    return;
  }
  await fs.append(path, line);
}

function formatDecisionLine(now: Date, phase: ImportPhase, message: string): string {
  const safeMessage = message.replace(/\r?\n/g, ' ').trim();
  return `- ${now.toISOString()} — ${phase} — ${safeMessage}\n`;
}

function decisionsHeader(slug: string): string {
  return `# Decisions — ${slug}`;
}

export function formatFailedDecision(
  code: number | undefined,
  reason: string,
  hint?: string,
): string {
  const codePart = typeof code === 'number' ? `${code}` : 'error';
  const hintPart = hint && hint.length > 0 ? ` (${hint.replace(/\r?\n/g, ' ')})` : '';
  return `failed: ${codePart} ${reason}${hintPart}`;
}

export async function recordDecisionFromError(
  fs: FileAdapterLike,
  slug: string,
  phase: ImportPhase,
  error: unknown,
  now: Date,
): Promise<void> {
  try {
    if (error instanceof McpFsError) {
      const { code, data } = error.rpcError;
      const summary = formatFailedDecision(code, data.reason, data.hint).slice('failed: '.length);
      await appendDecision(fs, slug, {
        phase,
        message: formatFailedDecision(code, data.reason, data.hint),
        now,
      });
      // Only auto-populate lastError when the caller hasn't already set one — importCommit
      // writes a stage-specific lastError before this runs and shouldn't be overwritten.
      const current = await readState(fs, slug).catch(() => undefined);
      if (current && (current.lastError === undefined || current.lastError.length === 0)) {
        await writeState(fs, slug, { lastError: summary }, now).catch(() => undefined);
      }
      return;
    }
    const message = error instanceof Error ? error.message : String(error);
    await appendDecision(fs, slug, {
      phase,
      message: formatFailedDecision(undefined, message),
      now,
    });
    const current = await readState(fs, slug).catch(() => undefined);
    if (current && (current.lastError === undefined || current.lastError.length === 0)) {
      await writeState(fs, slug, { lastError: message }, now).catch(() => undefined);
    }
  } catch {
    // best-effort: never let decisions logging mask the original error
  }
}

async function writeDecisionsRaw(
  fs: FileAdapterLike,
  slug: string,
  opts: { csvPath: string; now: Date },
): Promise<void> {
  const path = `${workdirVaultRel(slug)}/${DECISIONS_FILENAME}`;
  const initLine = formatDecisionLine(
    opts.now,
    'init',
    `created workdir, slug=${slug}, csvPath=${opts.csvPath}`,
  );
  await fs.write(path, `${decisionsHeader(slug)}\n\n${initLine}`);
}

export interface CopyToWorkdirOptions {
  readonly fs: FileAdapterLike;
  readonly src: ResolvedCsvPath;
  readonly workdirVaultRel: string;
  readonly filename: string;
  readonly readAbsoluteBinary: (abs: string) => Promise<ArrayBuffer>;
}

export async function copyToWorkdir(
  opts: CopyToWorkdirOptions,
): Promise<{ bytes: number; path: string }> {
  if (typeof opts.fs.writeBinary !== 'function') {
    throw new McpFsError(
      invalidInput({
        hint: 'file adapter lacks writeBinary support; cannot copy source CSV byte-for-byte',
        details: { workdir: opts.workdirVaultRel },
      }),
    );
  }
  let bytes: ArrayBuffer;
  if (opts.src.kind === 'absolute') {
    bytes = await opts.readAbsoluteBinary(opts.src.abs);
  } else {
    if (typeof opts.fs.readBinary !== 'function') {
      throw new McpFsError(
        invalidInput({
          hint: 'file adapter lacks readBinary support; cannot copy vault-relative source CSV',
          details: { src: opts.src.vaultRel },
        }),
      );
    }
    bytes = await opts.fs.readBinary(opts.src.vaultRel);
  }
  const destPath = `${opts.workdirVaultRel}/${opts.filename}`;
  await opts.fs.writeBinary(destPath, bytes);
  return { bytes: bytes.byteLength, path: destPath };
}

export async function removeWorkdirRecursive(fs: FileAdapterLike, dir: string): Promise<number> {
  if (typeof fs.rmdir === 'function') {
    const count = await countWorkdirFiles(fs, dir);
    await fs.rmdir(dir, true);
    return count;
  }
  if (typeof fs.list !== 'function') {
    if (await fs.exists(dir)) {
      await fs.remove(dir).catch(() => undefined);
    }
    return 0;
  }
  let total = 0;
  const stack: string[] = [dir];
  const dirs: string[] = [];
  while (stack.length > 0) {
    const current = stack.pop()!;
    dirs.push(current);
    const listing = await fs.list(current);
    for (const file of listing.files) {
      await fs.remove(file);
      total++;
    }
    for (const sub of listing.folders) stack.push(sub);
  }
  for (const d of dirs.reverse()) {
    await fs.remove(d).catch(() => undefined);
  }
  return total;
}

async function countWorkdirFiles(fs: FileAdapterLike, dir: string): Promise<number> {
  if (typeof fs.list !== 'function') return 0;
  let total = 0;
  const stack: string[] = [dir];
  while (stack.length > 0) {
    const current = stack.pop()!;
    const listing = await fs.list(current);
    total += listing.files.length;
    for (const sub of listing.folders) stack.push(sub);
  }
  return total;
}

export interface WriteStructuredCalls {
  readonly tempPath: string;
  readonly finalPath: string;
}

export interface WriteStructuredOptions {
  readonly fs: FileAdapterLike;
  readonly workdirVaultRel: string;
  readonly filename: string;
  readonly data: unknown;
  readonly onSteps?: (step: 'write-temp' | 'rename' | 'flush', path: string) => void;
}

export async function writeStructured(opts: WriteStructuredOptions): Promise<WriteStructuredCalls> {
  const finalPath = `${opts.workdirVaultRel}/${opts.filename}`;
  const tempPath = `${finalPath}.tmp`;
  const payload =
    typeof opts.data === 'string' ? opts.data : `${JSON.stringify(opts.data, null, 2)}\n`;
  if (await opts.fs.exists(tempPath)) await opts.fs.remove(tempPath);
  await opts.fs.write(tempPath, payload);
  opts.onSteps?.('write-temp', tempPath);
  opts.onSteps?.('flush', tempPath);
  if (await opts.fs.exists(finalPath)) await opts.fs.remove(finalPath);
  await opts.fs.rename(tempPath, finalPath);
  opts.onSteps?.('rename', finalPath);
  return { tempPath, finalPath };
}

export interface WriteTwoStructuredFile {
  readonly filename: string;
  readonly data: string;
  readonly previousFinal: string | null;
}

export interface WriteTwoStructuredOptions {
  readonly fs: FileAdapterLike;
  readonly workdirVaultRel: string;
  readonly files: readonly [WriteTwoStructuredFile, WriteTwoStructuredFile];
}

export interface WriteTwoStructuredResult {
  readonly finalPaths: readonly [string, string];
}

export async function writeTwoStructured(
  opts: WriteTwoStructuredOptions,
): Promise<WriteTwoStructuredResult> {
  const finals: [string, string] = [
    `${opts.workdirVaultRel}/${opts.files[0].filename}`,
    `${opts.workdirVaultRel}/${opts.files[1].filename}`,
  ];
  const temps: [string, string] = [`${finals[0]}.tmp`, `${finals[1]}.tmp`];
  for (let i = 0; i < 2; i++) {
    if (await opts.fs.exists(temps[i]!)) await opts.fs.remove(temps[i]!);
    await opts.fs.write(temps[i]!, opts.files[i]!.data);
  }
  if (await opts.fs.exists(finals[0])) await opts.fs.remove(finals[0]);
  await opts.fs.rename(temps[0], finals[0]);
  try {
    if (await opts.fs.exists(finals[1])) await opts.fs.remove(finals[1]);
    await opts.fs.rename(temps[1], finals[1]);
  } catch (error) {
    const previous = opts.files[0]!.previousFinal;
    if (previous !== null) {
      try {
        await opts.fs.write(finals[0], previous);
      } catch {
        // best-effort recovery
      }
    }
    throw error;
  }
  return { finalPaths: finals };
}

export interface AppendClassificationsOptions {
  readonly fs: FileAdapterLike;
  readonly workdirVaultRel: string;
  readonly lines: readonly string[];
}

export async function appendClassifications(
  opts: AppendClassificationsOptions,
): Promise<{ path: string; appendedBytes: number }> {
  const path = `${opts.workdirVaultRel}/classifications.jsonl`;
  const payload = opts.lines.map((l) => (l.endsWith('\n') ? l : `${l}\n`)).join('');
  const exists = await opts.fs.exists(path);
  if (!exists) {
    await opts.fs.write(path, payload);
  } else {
    await opts.fs.append(path, payload);
  }
  // Best-effort durability: stat round-trip stands in for fsync on the Obsidian adapter.
  await opts.fs.stat(path);
  return { path, appendedBytes: payload.length };
}

export async function readState(fs: FileAdapterLike, slug: string): Promise<ImportState> {
  const path = `${workdirVaultRel(slug)}/${STATE_FILENAME}`;
  if (!(await fs.exists(path))) {
    throw new McpFsError(workdirMissing({ details: { slug } }));
  }
  const raw = await fs.read(path);
  return parseStateMarkdown(raw, slug);
}

export interface WriteStatePartial {
  readonly phase?: ImportPhase;
  readonly classifyCursor?: { row: number; total: number } | null;
  readonly lastError?: string | null;
  readonly csvPath?: string;
  readonly note?: string;
}

export async function writeState(
  fs: FileAdapterLike,
  slug: string,
  partial: WriteStatePartial,
  now: Date,
): Promise<ImportState> {
  const path = `${workdirVaultRel(slug)}/${STATE_FILENAME}`;
  if (!(await fs.exists(path))) {
    throw new McpFsError(workdirMissing({ details: { slug } }));
  }
  const raw = await fs.read(path);
  const doc = parseStateDoc(raw, slug);
  const targetPhase = partial.phase ?? doc.state.phase;
  const nextError =
    partial.lastError === null ? undefined : (partial.lastError ?? doc.state.lastError);
  const nextCursor =
    partial.classifyCursor === null
      ? undefined
      : (partial.classifyCursor ?? doc.state.classifyCursor);
  const updatedAt = now.toISOString();
  const phases = advancePhases(doc.phases, {
    phase: targetPhase,
    status: deriveStatus(targetPhase, nextError),
    note: partial.note ?? '',
    explicitNote: partial.note !== undefined,
    updatedAt,
  });
  const next: ImportState = {
    ...doc.state,
    ...(partial.csvPath !== undefined ? { csvPath: partial.csvPath } : {}),
    phase: targetPhase,
    classifyCursor: nextCursor,
    lastError: nextError,
    updatedAt,
  };
  const rendered = renderStateDoc({ state: next, phases, trailer: doc.trailer });
  await fs.write(path, rendered);
  return next;
}

async function writeStateRaw(fs: FileAdapterLike, slug: string, state: ImportState): Promise<void> {
  const path = `${workdirVaultRel(slug)}/${STATE_FILENAME}`;
  const phases: PhaseRow[] = [
    {
      phase: state.phase,
      status: deriveStatus(state.phase, state.lastError),
      note: '',
      updatedAt: state.updatedAt,
    },
  ];
  const rendered = renderStateDoc({ state, phases, trailer: '' });
  await fs.write(path, rendered);
}

function deriveStatus(phase: ImportPhase, lastError: string | undefined): PhaseStatus {
  if (phase === 'error') return 'failed';
  if (lastError && lastError.length > 0) return 'failed';
  if (phase === 'done') return 'done';
  return 'active';
}

interface PhaseUpdate {
  readonly phase: ImportPhase;
  readonly status: PhaseStatus;
  readonly note: string;
  readonly explicitNote: boolean;
  readonly updatedAt: string;
}

function advancePhases(existing: readonly PhaseRow[], update: PhaseUpdate): PhaseRow[] {
  const out = existing.map((r) => ({ ...r }));
  const idx = out.findIndex((r) => r.phase === update.phase);
  if (idx === -1) {
    for (let i = 0; i < out.length; i++) {
      if (out[i]!.status === 'active') out[i] = { ...out[i]!, status: 'done' };
    }
    out.push({
      phase: update.phase,
      status: update.status,
      note: update.note,
      updatedAt: update.updatedAt,
    });
    return out;
  }
  const existingRow = out[idx]!;
  out[idx] = {
    phase: existingRow.phase,
    status: update.status,
    note: update.explicitNote ? update.note : existingRow.note,
    updatedAt: update.updatedAt,
  };
  for (let i = idx + 1; i < out.length; i++) {
    if (out[i]!.status === 'active') out[i] = { ...out[i]!, status: 'done' };
  }
  return out;
}

export function parseStateMarkdown(raw: string, slug?: string): ImportState {
  return parseStateDoc(raw, slug).state;
}

function parseStateDoc(raw: string, slug?: string): ParsedStateDoc {
  const phaseIdx = raw.indexOf(PHASES_HEADING);
  if (phaseIdx === -1) {
    throw new McpFsError(
      invalidInput({ hint: 'state.md missing "## Phases" section', details: { slug } }),
    );
  }
  const head = raw.slice(0, phaseIdx);
  const tail = raw.slice(phaseIdx + PHASES_HEADING.length);
  const map = parseMetadataBullets(head);
  const { rows, trailer } = parsePhaseTable(tail, slug);
  if (rows.length === 0) {
    throw new McpFsError(
      invalidInput({ hint: 'state.md phase table is empty', details: { slug } }),
    );
  }
  const lastRow = rows[rows.length - 1]!;
  const cursorRaw = map.classifyCursor;
  let classifyCursor: ImportState['classifyCursor'];
  if (cursorRaw && cursorRaw.length > 0) {
    const match = /row\s+(\d+)\s*,\s*total\s+(\d+)/.exec(cursorRaw);
    if (match) classifyCursor = { row: Number(match[1]), total: Number(match[2]) };
  }
  const parsed = ImportStateSchema.safeParse({
    jimApiVersion: map.jimApiVersion,
    slug: map.slug,
    csvPath: map.csvPath,
    workdir: map.workdir,
    phase: lastRow.phase,
    startedAt: map.startedAt,
    updatedAt: map.updatedAt ?? lastRow.updatedAt,
    classifyCursor,
    lastError: map.lastError && map.lastError.length > 0 ? map.lastError : undefined,
  });
  if (!parsed.success) {
    throw new McpFsError(
      invalidInput({
        hint: 'state.md failed schema validation',
        details: { slug, issues: parsed.error.issues },
      }),
    );
  }
  return { state: parsed.data, phases: rows, trailer };
}

function parseMetadataBullets(head: string): Record<string, string> {
  const map: Record<string, string> = {};
  for (const rawLine of head.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith('- ')) continue;
    const body = line.slice(2).trim();
    const colon = body.indexOf(':');
    if (colon === -1) continue;
    const key = body.slice(0, colon).trim();
    const value = body.slice(colon + 1).trim();
    if (key.length > 0) map[key] = value;
  }
  return map;
}

function parsePhaseTable(
  tail: string,
  slug: string | undefined,
): { rows: PhaseRow[]; trailer: string } {
  const lines = tail.split('\n');
  const rows: PhaseRow[] = [];
  let i = 0;
  while (i < lines.length && lines[i]!.trim().length === 0) i++;
  if (i >= lines.length || !lines[i]!.trim().startsWith('|')) {
    throw new McpFsError(
      invalidInput({ hint: 'state.md "## Phases" missing table header', details: { slug } }),
    );
  }
  const header = splitRow(lines[i]!);
  const expected = ['phase', 'status', 'note', 'updatedAt'];
  if (header.length < expected.length || !expected.every((e, k) => header[k] === e)) {
    throw new McpFsError(
      invalidInput({
        hint: 'state.md phase table header must be | phase | status | note | updatedAt |',
        details: { slug, header },
      }),
    );
  }
  i++;
  if (i >= lines.length || !/^\|[\s|:-]+\|/.test(lines[i]!.trim())) {
    throw new McpFsError(
      invalidInput({ hint: 'state.md phase table missing separator row', details: { slug } }),
    );
  }
  i++;
  for (; i < lines.length; i++) {
    const line = lines[i]!.trim();
    if (line.length === 0) break;
    if (!line.startsWith('|')) break;
    const cells = splitRow(line);
    if (cells.length < 4) {
      throw new McpFsError(
        invalidInput({
          hint: 'state.md phase row must have 4 cells',
          details: { slug, line },
        }),
      );
    }
    const phase = cells[0] as ImportPhase;
    const status = cells[1] as PhaseStatus;
    if (!IMPORT_PHASES.includes(phase) || !PHASE_STATUSES.includes(status)) {
      throw new McpFsError(
        invalidInput({
          hint: 'state.md phase row has invalid phase or status',
          details: { slug, phase, status },
        }),
      );
    }
    rows.push({ phase, status, note: cells[2] ?? '', updatedAt: cells[3] ?? '' });
  }
  const trailer = lines.slice(i).join('\n').replace(/^\n+/, '');
  return { rows, trailer };
}

function splitRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((c) => c.trim());
}

export function renderStateMarkdown(state: ImportState, existingRaw: string | null): string {
  if (existingRaw === null) {
    const phases: PhaseRow[] = [
      {
        phase: state.phase,
        status: deriveStatus(state.phase, state.lastError),
        note: '',
        updatedAt: state.updatedAt,
      },
    ];
    return renderStateDoc({ state, phases, trailer: '' });
  }
  try {
    const doc = parseStateDoc(existingRaw);
    return renderStateDoc({ state, phases: doc.phases, trailer: doc.trailer });
  } catch {
    return renderStateMarkdown(state, null);
  }
}

function renderStateDoc(doc: ParsedStateDoc): string {
  const { state } = doc;
  const meta: string[] = [
    `- jimApiVersion: ${state.jimApiVersion}`,
    `- slug: ${state.slug}`,
    `- csvPath: ${state.csvPath}`,
    `- workdir: ${state.workdir}`,
    `- startedAt: ${state.startedAt}`,
    `- updatedAt: ${state.updatedAt}`,
  ];
  if (state.classifyCursor) {
    meta.push(
      `- classifyCursor: row ${state.classifyCursor.row}, total ${state.classifyCursor.total}`,
    );
  }
  if (state.lastError && state.lastError.length > 0) {
    meta.push(`- lastError: ${state.lastError}`);
  }
  const table = renderPhaseTable(doc.phases);
  const trailer = doc.trailer.trim();
  const trailerBlock = trailer.length > 0 ? `\n${trailer}\n` : '';
  return `# Import state — ${state.slug}\n\n${meta.join('\n')}\n\n${PHASES_HEADING}\n\n${table}\n${trailerBlock}`;
}

function renderPhaseTable(phases: readonly PhaseRow[]): string {
  const header = '| phase | status | note | updatedAt |';
  const sep = '|-------|--------|------|-----------|';
  const rows = phases.map(
    (r) => `| ${r.phase} | ${r.status} | ${sanitizeCell(r.note)} | ${r.updatedAt} |`,
  );
  return [header, sep, ...rows].join('\n');
}

function sanitizeCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
}
