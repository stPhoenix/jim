import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';
import {
  McpFsError,
  copyToWorkdir,
  createWorkdir,
  removeWorkdirRecursive,
  resolveCsvPath,
} from '@/mcp/workdir';

export const IMPORT_CREATE_WORKDIR_NAME = 'import_create_workdir';

export const ImportCreateWorkdirInputShape = {
  csvPath: z.string().min(1),
} as const;

export const ImportCreateWorkdirInputSchema = z.object(ImportCreateWorkdirInputShape);

export type ImportCreateWorkdirInput = z.infer<typeof ImportCreateWorkdirInputSchema>;

export interface ImportCreateWorkdirDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
  readonly clock?: () => Date;
  readonly readAbsoluteBinary?: (abs: string) => Promise<ArrayBuffer>;
}

export interface ImportCreateWorkdirResult {
  readonly slug: string;
  readonly absWorkdir: string;
  readonly vaultRelWorkdir: string;
  readonly sourceCsvBytes: number;
}

function parseInput(input: unknown): ImportCreateWorkdirInput {
  const result = ImportCreateWorkdirInputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_create_workdir input', details: result.error.issues }),
    );
  }
  return result.data;
}

const NO_BINARY_READ_FALLBACK = async (): Promise<ArrayBuffer> => {
  throw new McpFsError(
    invalidInput({
      hint: 'absolute csvPath given but no readAbsoluteBinary dep wired; cannot copy source CSV',
    }),
  );
};

export async function importCreateWorkdirExec(
  deps: ImportCreateWorkdirDeps,
  input: ImportCreateWorkdirInput,
): Promise<ImportCreateWorkdirResult> {
  const now = (deps.clock ?? (() => new Date()))();
  const src = resolveCsvPath(input.csvPath);
  const created = await createWorkdir({
    fs: deps.fs,
    csvPath: input.csvPath,
    now,
  });
  try {
    const copyResult = await copyToWorkdir({
      fs: deps.fs,
      src,
      workdirVaultRel: created.vaultRelWorkdir,
      filename: 'source.csv',
      readAbsoluteBinary: deps.readAbsoluteBinary ?? NO_BINARY_READ_FALLBACK,
    });
    return { ...created, sourceCsvBytes: copyResult.bytes };
  } catch (error) {
    await removeWorkdirRecursive(deps.fs, created.vaultRelWorkdir).catch(() => undefined);
    throw error;
  }
}

export function importCreateWorkdirConfig(): Record<string, unknown> {
  return {
    title: 'import_create_workdir',
    description:
      'Allocates a unique workdir under <vault>/jim/imports/<slug>/, seeds state.md (phase=init), AND byte-copies the source CSV to <workdir>/source.csv. `csvPath` may be an absolute filesystem path or a vault-relative path. The agent must not read or write source.csv directly; mutate it via the csv_* heal tools.',
    inputSchema: ImportCreateWorkdirInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importCreateWorkdirHandler(
  deps: ImportCreateWorkdirDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(deps.mcpLog, IMPORT_CREATE_WORKDIR_NAME, async () => {
      const result = await importCreateWorkdirExec(deps, typed);
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      };
    });
  };
}

export function registerImportCreateWorkdirTool(
  server: JimMcpServer,
  deps: ImportCreateWorkdirDeps,
): void {
  server.registerTool(
    IMPORT_CREATE_WORKDIR_NAME,
    importCreateWorkdirConfig(),
    importCreateWorkdirHandler(deps) as (...args: unknown[]) => unknown,
  );
}
