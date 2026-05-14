import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { csvRowSchema } from '@/csv/schema';
import { applyMapping } from '@/import/applyMapping';
import { invalidInput, phaseMismatch, workdirMissing } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { ImportPhase } from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import { loadClassifications, loadMapping, parseSourceCsv } from '@/mcp/tools/importDryRun';
import { McpFsError, readState, workdirVaultRel } from '@/mcp/workdir';

export const IMPORT_PREVIEW_MAPPING_NAME = 'import_preview_mapping';

const PREVIEW_LIMIT_DEFAULT = 5;
const PREVIEW_LIMIT_MAX = 20;

export const ImportPreviewMappingInputShape = {
  slug: z.string().min(1),
  limit: z.number().int().min(1).max(PREVIEW_LIMIT_MAX).optional(),
} as const;

const InputSchema = z.object(ImportPreviewMappingInputShape);

const ALLOWED_PHASES: ReadonlySet<ImportPhase> = new Set<ImportPhase>([
  'map',
  'classify',
  'dryrun',
  'review',
]);

export interface PreviewFieldError {
  readonly field: string;
  readonly reason: string;
}

export interface PreviewRow {
  readonly rowIndex: number;
  readonly raw: Record<string, string>;
  readonly mapped: Record<string, string> | null;
  readonly fieldErrors: ReadonlyArray<PreviewFieldError>;
}

export interface PreviewReport {
  readonly slug: string;
  readonly totalSourceRows: number;
  readonly previewLimit: number;
  readonly preview: ReadonlyArray<PreviewRow>;
  readonly summary: { readonly valid: number; readonly invalid: number };
}

export interface ImportPreviewMappingDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
}

export async function importPreviewMappingExec(
  deps: ImportPreviewMappingDeps,
  input: { slug: string; limit?: number },
): Promise<PreviewReport> {
  const workdir = workdirVaultRel(input.slug);
  if (!(await deps.fs.exists(workdir))) {
    throw new McpFsError(workdirMissing({ details: { slug: input.slug } }));
  }
  const state = await readState(deps.fs, input.slug);
  if (!ALLOWED_PHASES.has(state.phase)) {
    throw new McpFsError(
      phaseMismatch({
        hint: `import_preview_mapping requires phase in {map,classify,dryrun,review}; got ${state.phase}. Run import_write_mapping first.`,
        details: { phase: state.phase, allowed: [...ALLOWED_PHASES] },
      }),
    );
  }
  const mapping = await loadMapping(deps.fs, workdir);
  const classifications = await loadClassifications(deps.fs, workdir);
  const csvText = await deps.fs.read(`${workdir}/source.csv`);
  const rawRows = parseSourceCsv(csvText);
  const limit = Math.min(input.limit ?? PREVIEW_LIMIT_DEFAULT, PREVIEW_LIMIT_MAX);
  const slice = rawRows.slice(0, limit);

  const preview: PreviewRow[] = [];
  let valid = 0;
  let invalid = 0;
  for (let i = 0; i < slice.length; i++) {
    const raw = slice[i]!;
    const remapped = applyMapping(raw, mapping, i, classifications);
    const fieldErrors = collectPreviewFieldErrors(remapped);
    if (fieldErrors.length === 0) valid++;
    else invalid++;
    preview.push({
      rowIndex: i,
      raw,
      mapped: remapped.mapped,
      fieldErrors,
    });
  }

  return {
    slug: input.slug,
    totalSourceRows: rawRows.length,
    previewLimit: limit,
    preview,
    summary: { valid, invalid },
  };
}

function collectPreviewFieldErrors(remapped: {
  mapped: Record<string, string> | null;
  mapError: { field: string; reason: string } | null;
}): PreviewFieldError[] {
  const fieldErrors: PreviewFieldError[] = [];
  if (remapped.mapError) {
    fieldErrors.push({ field: remapped.mapError.field, reason: remapped.mapError.reason });
  }
  if (!remapped.mapped) return fieldErrors;
  const result = csvRowSchema.safeParse(remapped.mapped);
  if (result.success) return fieldErrors;
  for (const issue of result.error.issues) {
    fieldErrors.push({
      field: issue.path.join('.') || '(row)',
      reason: issue.message,
    });
  }
  return fieldErrors;
}

function parseInput(input: unknown): { slug: string; limit?: number } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({
        hint: 'import_preview_mapping expects {slug:string, limit?:1-20}',
        details: result.error.issues,
      }),
    );
  }
  return result.data;
}

export function importPreviewMappingConfig(): Record<string, unknown> {
  return {
    title: IMPORT_PREVIEW_MAPPING_NAME,
    description:
      'Applies the persisted mapping to the first N rows (default 5, max 20) and returns mapped output with per-field validation errors. Read-only; no DB or workdir mutation. Use after import_write_mapping to catch mapping bugs before classifying.',
    inputSchema: ImportPreviewMappingInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importPreviewMappingHandler(
  deps: ImportPreviewMappingDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_PREVIEW_MAPPING_NAME,
      async () => {
        const result = await importPreviewMappingExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportPreviewMappingTool(
  server: JimMcpServer,
  deps: ImportPreviewMappingDeps,
): void {
  server.registerTool(
    IMPORT_PREVIEW_MAPPING_NAME,
    importPreviewMappingConfig(),
    importPreviewMappingHandler(deps) as (...args: unknown[]) => unknown,
  );
}
