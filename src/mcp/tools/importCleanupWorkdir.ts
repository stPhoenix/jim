import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput, phaseMismatch, workdirMissing } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';
import { McpFsError, readState, workdirVaultRel } from '@/mcp/workdir';

export const IMPORT_CLEANUP_WORKDIR_NAME = 'import_cleanup_workdir';

export const ImportCleanupWorkdirInputShape = {
  slug: z.string().min(1),
} as const;

const InputSchema = z.object(ImportCleanupWorkdirInputShape);

export interface ImportCleanupWorkdirResult {
  readonly slug: string;
  readonly removedPath: string;
  readonly removedFiles: number;
}

export interface ImportCleanupWorkdirDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
}

export async function importCleanupWorkdirExec(
  deps: ImportCleanupWorkdirDeps,
  input: { slug: string },
): Promise<ImportCleanupWorkdirResult> {
  const workdir = workdirVaultRel(input.slug);
  if (!(await deps.fs.exists(workdir))) {
    throw new McpFsError(workdirMissing({ details: { slug: input.slug } }));
  }
  const state = await readState(deps.fs, input.slug);
  if (state.phase !== 'done') {
    throw new McpFsError(
      phaseMismatch({
        hint: 'cleanup refused: workdir phase must be done',
        details: { slug: input.slug, phase: state.phase },
      }),
    );
  }
  const removedFiles = await removeRecursive(deps.fs, workdir);
  return { slug: input.slug, removedPath: workdir, removedFiles };
}

async function removeRecursive(fs: FileAdapterLike, dir: string): Promise<number> {
  if (typeof fs.rmdir === 'function') {
    const count = await countFiles(fs, dir);
    await fs.rmdir(dir, true);
    return count;
  }
  if (typeof fs.list !== 'function') {
    throw new McpFsError(
      invalidInput({
        hint: 'file adapter lacks list/rmdir support; cleanup not possible',
      }),
    );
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
    for (const sub of listing.folders) {
      stack.push(sub);
    }
  }
  for (const d of dirs.reverse()) {
    await fs.remove(d).catch(() => undefined);
  }
  return total;
}

async function countFiles(fs: FileAdapterLike, dir: string): Promise<number> {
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

function parseInput(input: unknown): { slug: string } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_cleanup_workdir input', details: result.error.issues }),
    );
  }
  return result.data;
}

export function importCleanupWorkdirConfig(): Record<string, unknown> {
  return {
    title: 'import_cleanup_workdir',
    description:
      'DESTRUCTIVE. Removes the workdir at <vault>/jim/imports/<slug>/ after a successful import (state.phase must be "done"). User confirmation required.',
    inputSchema: ImportCleanupWorkdirInputShape,
    annotations: {
      destructiveHint: true,
      requireConfirmation: true,
    },
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importCleanupWorkdirHandler(
  deps: ImportCleanupWorkdirDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_CLEANUP_WORKDIR_NAME,
      async () => {
        const result = await importCleanupWorkdirExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportCleanupWorkdirTool(
  server: JimMcpServer,
  deps: ImportCleanupWorkdirDeps,
): void {
  server.registerTool(
    IMPORT_CLEANUP_WORKDIR_NAME,
    importCleanupWorkdirConfig(),
    importCleanupWorkdirHandler(deps) as (...args: unknown[]) => unknown,
  );
}
