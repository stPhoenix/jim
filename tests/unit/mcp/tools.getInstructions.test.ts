import { describe, expect, it } from 'vitest';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import { getInstructionSlice } from '@/mcp/prompts/slices';
import { IMPORT_INSTRUCTIONS_NAMES, type InstructionsName } from '@/mcp/schemas';
import {
  GET_INSTRUCTIONS_NAME,
  GetInstructionsInputShape,
  getInstructionsConfig,
  getInstructionsExec,
  getInstructionsHandler,
} from '@/mcp/tools/getInstructions';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

function mcpLog(): McpLog {
  return new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
}

describe('get_instructions', () => {
  it.each(IMPORT_INSTRUCTIONS_NAMES)('exec(%s) returns the slice body', (name) => {
    const r = getInstructionsExec({ name });
    expect(r.name).toBe(name);
    expect(r.instructions).toBe(getInstructionSlice(name));
    expect(r.instructions.length).toBeGreaterThan(20);
  });

  it('handler returns structured content for a known name', async () => {
    const handler = getInstructionsHandler({ mcpLog: mcpLog() });
    const result = (await handler({ name: 'import_overview' })) as {
      structuredContent: { name: InstructionsName; instructions: string };
      content: Array<{ type: string; text: string }>;
    };
    expect(result.structuredContent.name).toBe('import_overview');
    expect(result.structuredContent.instructions).toBe(getInstructionSlice('import_overview'));
    expect(result.content[0]!.type).toBe('text');
  });

  it('handler rejects unknown name with -32602', async () => {
    const handler = getInstructionsHandler({ mcpLog: mcpLog() });
    await expect(handler({ name: 'does_not_exist' })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('handler rejects missing name with -32602', async () => {
    const handler = getInstructionsHandler({ mcpLog: mcpLog() });
    await expect(handler({})).rejects.toMatchObject({ rpcError: { code: -32602 } });
  });

  it('handler rejects non-string name with -32602', async () => {
    const handler = getInstructionsHandler({ mcpLog: mcpLog() });
    await expect(handler({ name: 42 })).rejects.toMatchObject({ rpcError: { code: -32602 } });
  });

  it('config publishes inputSchema (raw shape)', () => {
    const cfg = getInstructionsConfig();
    expect(cfg.inputSchema).toBe(GetInstructionsInputShape);
  });

  it('name constant', () => {
    expect(GET_INSTRUCTIONS_NAME).toBe('get_instructions');
  });
});
