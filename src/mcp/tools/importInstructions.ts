import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import { getTemplateBody, renderImportCsvPrompt } from '@/mcp/prompts/importCsv';
import type { JimMcpServer } from '@/mcp/server';
import { McpFsError, readState } from '@/mcp/workdir';
import { renderStateMarkdown } from '@/mcp/workdir';

export const IMPORT_GET_INSTRUCTIONS_NAME = 'import_get_instructions';

export const ImportGetInstructionsInputShape = {
  slug: z.string().min(1).optional(),
  csv_path: z.string().min(1).optional(),
  categories: z.string().optional(),
} as const;

const InputSchema = z.object(ImportGetInstructionsInputShape);

export interface ImportGetInstructionsDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
}

export interface ImportGetInstructionsResult {
  readonly instructions: string;
}

export async function importGetInstructionsExec(
  deps: ImportGetInstructionsDeps,
  input: { slug?: string; csv_path?: string; categories?: string },
): Promise<ImportGetInstructionsResult> {
  const base =
    input.csv_path !== undefined
      ? renderImportCsvPrompt({ csv_path: input.csv_path, categories: input.categories })
      : getTemplateBody();
  if (input.slug === undefined) {
    return { instructions: base };
  }
  try {
    const state = await readState(deps.fs, input.slug);
    const stateBlock = renderStateMarkdown(state, null);
    return { instructions: `${base}\n\n## Resume state\n\n${stateBlock}` };
  } catch (error) {
    if (error instanceof McpFsError && error.rpcError.data.reason === 'workdir-missing') {
      return {
        instructions: `${base}\n\n> state.md: workdir ${input.slug} not found`,
      };
    }
    throw error;
  }
}

function parseInput(input: unknown): { slug?: string; csv_path?: string; categories?: string } {
  const result = InputSchema.safeParse(input ?? {});
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_get_instructions input', details: result.error.issues }),
    );
  }
  return result.data;
}

export function importGetInstructionsConfig(): Record<string, unknown> {
  return {
    title: 'import_get_instructions',
    description:
      'Legacy. Returns the import_csv workflow body (slim master since v1.2). With { csv_path } (and optional { categories }), substitutes placeholders. With { slug }, appends the resume state.md (metadata bullets + phase table). New agents should prefer get_instructions({ name }) for on-demand per-phase slices.',
    inputSchema: ImportGetInstructionsInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importGetInstructionsHandler(
  deps: ImportGetInstructionsDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_GET_INSTRUCTIONS_NAME,
      async () => {
        const result = await importGetInstructionsExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      typed.slug !== undefined ? { slug: typed.slug } : {},
    );
  };
}

export function registerImportGetInstructionsTool(
  server: JimMcpServer,
  deps: ImportGetInstructionsDeps,
): void {
  server.registerTool(
    IMPORT_GET_INSTRUCTIONS_NAME,
    importGetInstructionsConfig(),
    importGetInstructionsHandler(deps) as (...args: unknown[]) => unknown,
  );
}
