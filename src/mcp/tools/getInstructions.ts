import { z } from 'zod';
import { invalidInput } from '@/mcp/errors';
import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import { getInstructionSlice } from '@/mcp/prompts/slices';
import { INSTRUCTIONS_NAMES, InstructionsNameSchema, type InstructionsName } from '@/mcp/schemas';
import type { JimMcpServer } from '@/mcp/server';
import { McpFsError } from '@/mcp/workdir';

export const GET_INSTRUCTIONS_NAME = 'get_instructions';

export const GetInstructionsInputShape = {
  name: InstructionsNameSchema,
} as const;

const InputSchema = z.object(GetInstructionsInputShape);

export interface GetInstructionsDeps {
  readonly mcpLog: McpLog;
}

export interface GetInstructionsResult {
  readonly name: InstructionsName;
  readonly instructions: string;
}

export function getInstructionsExec(input: { name: InstructionsName }): GetInstructionsResult {
  return { name: input.name, instructions: getInstructionSlice(input.name) };
}

function parseInput(input: unknown): { name: InstructionsName } {
  const result = InputSchema.safeParse(input);
  if (!result.success) {
    throw new McpFsError(
      invalidInput({
        hint: 'get_instructions input',
        details: { issues: result.error.issues, validNames: INSTRUCTIONS_NAMES },
      }),
    );
  }
  return result.data;
}

export function getInstructionsConfig(): Record<string, unknown> {
  return {
    title: 'get_instructions',
    description:
      'Returns a feature-namespaced instruction slice by name. Feature-scoped names follow <feature>_<topic>. Import names: import_overview, import_phase_init, import_phase_inspect, import_phase_map, import_phase_classify, import_phase_verify, import_phase_finish, import_healing, import_errors.',
    inputSchema: GetInstructionsInputShape,
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function getInstructionsHandler(
  deps: GetInstructionsDeps,
): (input: unknown) => Promise<unknown> {
  return async (input) => {
    const typed = parseInput(input);
    return withMcpLog(deps.mcpLog, GET_INSTRUCTIONS_NAME, async () => {
      const result = getInstructionsExec(typed);
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      };
    });
  };
}

export function registerGetInstructionsTool(server: JimMcpServer, deps: GetInstructionsDeps): void {
  server.registerTool(
    GET_INSTRUCTIONS_NAME,
    getInstructionsConfig(),
    getInstructionsHandler(deps) as (...args: unknown[]) => unknown,
  );
}
