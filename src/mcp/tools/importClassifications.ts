import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput, unknownCategory, workdirMissing } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import { ClassificationSchema, type Classification } from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import {
  McpFsError,
  appendDecision,
  recordDecisionFromError,
  workdirVaultRel,
  writeState,
  writeStructured,
} from '@/mcp/workdir';

export const IMPORT_WRITE_CLASSIFICATIONS_NAME = 'import_write_classifications';

export const ImportWriteClassificationsInputShape = {
  slug: z.string().min(1),
  items: z.array(ClassificationSchema),
  allowedCategories: z.array(z.string()).optional(),
} as const;

const InputSchema = z.object(ImportWriteClassificationsInputShape);

export interface ImportWriteClassificationsDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
  readonly categoriesExisting: () => Promise<readonly string[]>;
  readonly clock?: () => Date;
}

export interface ImportWriteClassificationsResult {
  readonly ok: true;
  readonly written: number;
  readonly totalRecorded: number;
}

export async function importWriteClassificationsExec(
  deps: ImportWriteClassificationsDeps,
  input: { slug: string; items: Classification[]; allowedCategories?: string[] },
): Promise<ImportWriteClassificationsResult> {
  const clock = deps.clock ?? (() => new Date());
  const workdir = workdirVaultRel(input.slug);
  if (!(await deps.fs.exists(workdir))) {
    throw new McpFsError(workdirMissing({ details: { slug: input.slug } }));
  }
  try {
    const existing = await readClassifications(deps.fs, workdir);
    const totalRecordedBefore = existing.size;
    if (input.items.length === 0) {
      return { ok: true, written: 0, totalRecorded: totalRecordedBefore };
    }
    const existingCategories = await deps.categoriesExisting();
    const universe = new Set<string>([...existingCategories, ...(input.allowedCategories ?? [])]);
    const offenders: Array<{ rowIndex: number; category: string }> = [];
    for (const item of input.items) {
      if (!universe.has(item.category)) {
        offenders.push({ rowIndex: item.rowIndex, category: item.category });
      }
    }
    if (offenders.length > 0) {
      throw new McpFsError(
        unknownCategory({
          hint: 'rows reference categories outside allowedCategories ∪ categories_existing()',
          details: { rows: offenders },
        }),
      );
    }
    const merged = new Map(existing);
    for (const item of input.items) merged.set(item.rowIndex, item);
    const written = countWrittenFromBatch(input.items);
    const sorted = Array.from(merged.values()).sort((a, b) => a.rowIndex - b.rowIndex);
    const payload =
      sorted.map((c) => JSON.stringify(c)).join('\n') + (sorted.length > 0 ? '\n' : '');
    await writeStructured({
      fs: deps.fs,
      workdirVaultRel: workdir,
      filename: 'classifications.jsonl',
      data: payload,
    });
    const now = clock();
    await writeState(deps.fs, input.slug, { phase: 'classify' }, now);
    await appendDecision(deps.fs, input.slug, {
      phase: 'classify',
      message: `batch +${written}, totalRecorded=${merged.size}`,
      now,
    });
    return { ok: true, written, totalRecorded: merged.size };
  } catch (error) {
    await recordDecisionFromError(deps.fs, input.slug, 'classify', error, clock());
    throw error;
  }
}

function countWrittenFromBatch(items: readonly Classification[]): number {
  const seen = new Set<number>();
  for (const item of items) seen.add(item.rowIndex);
  return seen.size;
}

async function readClassifications(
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

function parseInput(input: unknown): {
  slug: string;
  items: Classification[];
  allowedCategories?: string[];
} {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_write_classifications input', details: result.error.issues }),
    );
  }
  return {
    slug: result.data.slug,
    items: result.data.items,
    allowedCategories: result.data.allowedCategories,
  };
}

export function importWriteClassificationsConfig(): Record<string, unknown> {
  return {
    title: 'import_write_classifications',
    description:
      'Upserts per-row category classifications into classifications.jsonl (last-write-wins). Rejects the whole batch on any unknown category.',
    inputSchema: ImportWriteClassificationsInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importWriteClassificationsHandler(
  deps: ImportWriteClassificationsDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_WRITE_CLASSIFICATIONS_NAME,
      async () => {
        const result = await importWriteClassificationsExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportWriteClassificationsTool(
  server: JimMcpServer,
  deps: ImportWriteClassificationsDeps,
): void {
  server.registerTool(
    IMPORT_WRITE_CLASSIFICATIONS_NAME,
    importWriteClassificationsConfig(),
    importWriteClassificationsHandler(deps) as (...args: unknown[]) => unknown,
  );
}
