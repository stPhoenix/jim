import { z } from 'zod';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { invalidInput } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import {
  PHASE_TO_INSTRUCTIONS_SLICE,
  type ImportState,
  type InstructionsName,
} from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import { McpFsError, readState } from '@/mcp/workdir';

export const IMPORT_GET_STATE_NAME = 'import_get_state';

export const ImportGetStateInputShape = {
  slug: z.string().min(1),
} as const;

const InputSchema = z.object(ImportGetStateInputShape);

export interface ImportGetStateDeps {
  readonly fs: FileAdapterLike;
  readonly mcpLog: McpLog;
}

export interface ImportGetStateResult extends ImportState {
  readonly recommendedSlice: InstructionsName;
}

export async function importGetStateExec(
  deps: ImportGetStateDeps,
  input: { slug: string },
): Promise<ImportGetStateResult> {
  const state = await readState(deps.fs, input.slug);
  return { ...state, recommendedSlice: PHASE_TO_INSTRUCTIONS_SLICE[state.phase] };
}

function parseInput(input: unknown): { slug: string } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({ hint: 'import_get_state input', details: result.error.issues }),
    );
  }
  return result.data;
}

export function importGetStateConfig(): Record<string, unknown> {
  return {
    title: 'import_get_state',
    description:
      'Returns the parsed metadata + current phase from <vault>/jim/imports/<slug>/state.md (resume helper). Includes recommendedSlice — pass to get_instructions to fetch the right phase doc, especially after a heal that may have regressed the phase.',
    inputSchema: ImportGetStateInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importGetStateHandler(
  deps: ImportGetStateDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(
      deps.mcpLog,
      IMPORT_GET_STATE_NAME,
      async () => {
        const result = await importGetStateExec(deps, typed);
        return {
          content: [{ type: 'text', text: JSON.stringify(result) }],
          structuredContent: result,
        };
      },
      { slug: typed.slug },
    );
  };
}

export function registerImportGetStateTool(server: JimMcpServer, deps: ImportGetStateDeps): void {
  server.registerTool(
    IMPORT_GET_STATE_NAME,
    importGetStateConfig(),
    importGetStateHandler(deps) as (...args: unknown[]) => unknown,
  );
}
