import Papa from 'papaparse';
import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput, mappingInvalid, workdirMissing } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import { ImportMappingSchema, type ImportMapping } from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import {
  McpFsError,
  appendDecision,
  recordDecisionFromError,
  workdirVaultRel,
  writeState,
  writeStructured,
} from '@/mcp/workdir';

export const IMPORT_WRITE_MAPPING_NAME = 'import_write_mapping';

export const ImportWriteMappingInputShape = {
  slug: z.string().min(1),
  mapping: z.unknown(),
} as const;

const InputSchema = z.object(ImportWriteMappingInputShape);

export interface ImportWriteMappingDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
  readonly clock?: () => Date;
}

export interface ImportWriteMappingResult {
  readonly ok: true;
}

export async function importWriteMappingExec(
  deps: ImportWriteMappingDeps,
  input: { slug: string; mapping: unknown },
): Promise<ImportWriteMappingResult> {
  const clock = deps.clock ?? (() => new Date());
  const workdir = workdirVaultRel(input.slug);
  if (!(await deps.fs.exists(workdir))) {
    throw new McpFsError(workdirMissing({ details: { slug: input.slug } }));
  }
  try {
    const candidate = coerceMappingCandidate(input.mapping);
    const parsed = ImportMappingSchema.safeParse(candidate);
    if (!parsed.success) {
      throw new McpFsError(
        mappingInvalid({
          hint: 'mapping failed Zod schema',
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        }),
      );
    }
    const mapping: ImportMapping = parsed.data;
    await validateAgainstHeaders(deps.fs, workdir, mapping);
    await writeStructured({
      fs: deps.fs,
      workdirVaultRel: workdir,
      filename: 'mapping.json',
      data: mapping,
    });
    const now = clock();
    await writeState(deps.fs, input.slug, { phase: 'map' }, now);
    await appendDecision(deps.fs, input.slug, {
      phase: 'map',
      message: `done: amountSign=${mapping.amountSign}, dateFormat=${mapping.dateFormat}`,
      now,
    });
    return { ok: true };
  } catch (error) {
    await recordDecisionFromError(deps.fs, input.slug, 'map', error, clock());
    throw error;
  }
}

function coerceMappingCandidate(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new McpFsError(
      mappingInvalid({
        hint: 'mapping arrived as an empty string; pass a JSON object or non-empty JSON text',
        details: { receivedType: 'string', length: 0 },
      }),
    );
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch (err) {
    throw new McpFsError(
      mappingInvalid({
        hint: 'mapping arrived as a string but failed JSON.parse — send a JSON object or valid JSON text',
        details: {
          receivedType: 'string',
          parseError: err instanceof Error ? err.message : String(err),
          preview: trimmed.length > 120 ? `${trimmed.slice(0, 120)}…` : trimmed,
        },
      }),
    );
  }
}

async function validateAgainstHeaders(
  fs: FileAdapterLike,
  workdir: string,
  mapping: ImportMapping,
): Promise<void> {
  const headers = await loadHeaders(fs, workdir);
  if (headers === null) {
    throw new McpFsError(
      mappingInvalid({
        hint: 'cannot validate csvFields: profile.json absent and source.csv headers unparseable — run csv_inspect or apply a csv_* heal first',
        details: { workdir },
      }),
    );
  }
  const headerSet = new Set(headers);
  const referenced = collectReferencedHeaders(mapping);
  const unknown = referenced.filter((h) => !headerSet.has(h));
  if (unknown.length > 0) {
    throw new McpFsError(
      mappingInvalid({
        hint: 'csvFields references unknown header(s)',
        details: { unknownHeader: unknown, headers },
      }),
    );
  }
}

async function loadHeaders(fs: FileAdapterLike, workdir: string): Promise<string[] | null> {
  const profilePath = `${workdir}/profile.json`;
  if (await fs.exists(profilePath)) {
    const raw = await fs.read(profilePath);
    try {
      const profile = JSON.parse(raw) as { headers?: string[] };
      const fromProfile = (profile.headers ?? []).filter((h) => h.length > 0);
      if (fromProfile.length > 0) return fromProfile;
    } catch {
      // fall through to source.csv
    }
  }
  const sourcePath = `${workdir}/source.csv`;
  if (!(await fs.exists(sourcePath))) return null;
  const text = await fs.read(sourcePath);
  const r = Papa.parse<Record<string, string>>(text, {
    header: true,
    preview: 1,
    skipEmptyLines: 'greedy',
  });
  const fromSource = (r.meta.fields ?? []).map((h) => String(h)).filter((h) => h.length > 0);
  return fromSource.length > 0 ? fromSource : null;
}

function collectReferencedHeaders(mapping: ImportMapping): string[] {
  const fields = mapping.csvFields;
  const refs: string[] = [];
  for (const key of Object.keys(fields) as Array<keyof typeof fields>) {
    const value = fields[key];
    if (typeof value === 'string' && value.length > 0) refs.push(value);
  }
  if (mapping.splitCredit) {
    if (mapping.splitCredit.credit) refs.push(mapping.splitCredit.credit);
    if (mapping.splitCredit.debit) refs.push(mapping.splitCredit.debit);
  }
  return refs;
}

function parseInput(input: unknown): { slug: string; mapping: unknown } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_write_mapping input', details: result.error.issues }),
    );
  }
  return { slug: result.data.slug, mapping: result.data.mapping };
}

export function importWriteMappingConfig(): Record<string, unknown> {
  return {
    title: 'import_write_mapping',
    description:
      'Validates an ImportMapping for the given slug and writes mapping.json atomically (last-write-wins). The mapping argument accepts either a JSON object or a JSON-encoded string (auto-parsed).',
    inputSchema: ImportWriteMappingInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importWriteMappingHandler(
  deps: ImportWriteMappingDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_WRITE_MAPPING_NAME,
      async () => {
        const result = await importWriteMappingExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportWriteMappingTool(
  server: JimMcpServer,
  deps: ImportWriteMappingDeps,
): void {
  server.registerTool(
    IMPORT_WRITE_MAPPING_NAME,
    importWriteMappingConfig(),
    importWriteMappingHandler(deps) as (...args: unknown[]) => unknown,
  );
}
