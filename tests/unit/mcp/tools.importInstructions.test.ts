import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import { getTemplateBody, renderImportCsvPrompt } from '@/mcp/prompts/importCsv';
import {
  IMPORT_GET_INSTRUCTIONS_NAME,
  ImportGetInstructionsInputShape,
  importGetInstructionsConfig,
  importGetInstructionsExec,
  importGetInstructionsHandler,
} from '@/mcp/tools/importInstructions';
import { createWorkdir } from '@/mcp/workdir';

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryFs implements FileAdapterLike {
  files = new Map<string, string>();
  dirs = new Set<string>();
  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
  }
  async read(path: string): Promise<string> {
    const v = this.files.get(path);
    if (v === undefined) throw new Error(`missing ${path}`);
    return v;
  }
  async write(path: string, data: string): Promise<void> {
    this.files.set(path, data);
  }
  async append(path: string, data: string): Promise<void> {
    this.files.set(path, (this.files.get(path) ?? '') + data);
  }
  async remove(path: string): Promise<void> {
    this.files.delete(path);
  }
  async rename(from: string, to: string): Promise<void> {
    const v = this.files.get(from);
    if (v === undefined) throw new Error(`missing ${from}`);
    this.files.delete(from);
    this.files.set(to, v);
  }
  async stat(path: string): Promise<{ size: number } | null> {
    const v = this.files.get(path);
    return v === undefined ? null : { size: v.length };
  }
}

const T = new Date('2026-05-11T18:30:42.000Z');

describe('import_get_instructions', () => {
  it('without slug → returns template body byte-equal to F15 cache', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await importGetInstructionsExec({ fs, mcpLog }, {});
    expect(r.instructions).toBe(getTemplateBody());
  });

  it('with slug + live workdir → base + state.md block appended', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const w = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const r = await importGetInstructionsExec({ fs, mcpLog }, { slug: w.slug });
    expect(r.instructions.startsWith(getTemplateBody())).toBe(true);
    expect(r.instructions).toContain('## Resume state');
    expect(r.instructions).toContain(`- slug: ${w.slug}`);
    expect(r.instructions).toContain('## Phases');
    expect(r.instructions).toContain('| init | active |');
  });

  it('with slug + missing workdir → base + single warning line', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await importGetInstructionsExec({ fs, mcpLog }, { slug: 'nope' });
    expect(r.instructions.startsWith(getTemplateBody())).toBe(true);
    expect(r.instructions).toContain('> state.md: workdir nope not found');
  });

  it('base text equals prompt body modulo SDK substitution', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await importGetInstructionsExec({ fs, mcpLog }, {});
    // Substituting r.instructions yields the same output as renderImportCsvPrompt:
    const renderedFromTool = r.instructions
      .replace(/\{\{csv_path\}\}/g, 'X.csv')
      .replace(/\{\{categories_block\}\}/g, '- A');
    const rendered = renderImportCsvPrompt({ csv_path: 'X.csv', categories: 'A' });
    expect(renderedFromTool).toBe(rendered);
  });

  it('handler malformed input → -32602', async () => {
    const handler = importGetInstructionsHandler({
      fs: new MemoryFs(),
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    await expect(handler({ slug: 123 })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('with csv_path → placeholders substituted, no {{csv_path}} remaining', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await importGetInstructionsExec({ fs, mcpLog }, { csv_path: 'imports/bank.csv' });
    expect(r.instructions).toContain('imports/bank.csv');
    expect(r.instructions).not.toContain('{{csv_path}}');
    expect(r.instructions).not.toContain('{{categories_block}}');
  });

  it('with csv_path + categories → categories block reflects override', async () => {
    const fs = new MemoryFs();
    const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
    const r = await importGetInstructionsExec(
      { fs, mcpLog },
      { csv_path: 'a.csv', categories: 'Food, Rent' },
    );
    expect(r.instructions).toBe(
      renderImportCsvPrompt({ csv_path: 'a.csv', categories: 'Food, Rent' }),
    );
    expect(r.instructions).toContain('- Food');
    expect(r.instructions).toContain('- Rent');
  });

  it('config publishes inputSchema (raw shape)', () => {
    const cfg = importGetInstructionsConfig();
    expect(cfg.inputSchema).toBe(ImportGetInstructionsInputShape);
  });

  it('name constant', () => {
    expect(IMPORT_GET_INSTRUCTIONS_NAME).toBe('import_get_instructions');
  });
});
