import { McpError } from '@modelcontextprotocol/sdk/types.js';
import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_WRITE_MAPPING_NAME,
  importWriteMappingExec,
  importWriteMappingHandler,
} from '@/mcp/tools/importMapping';
import { createWorkdir, readState } from '@/mcp/workdir';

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

const T0 = new Date('2026-05-11T18:30:42.000Z');

async function bootstrap(opts: { withSource?: boolean } = {}) {
  const fs = new MemoryFs();
  const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
  const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T0 });
  if (opts.withSource !== false) {
    fs.files.set(
      `${r.vaultRelWorkdir}/source.csv`,
      'date,desc,amount,currency\n2026-01-01,Coffee,1.50,USD\n',
    );
  }
  return { fs, mcpLog, slug: r.slug, workdir: r.vaultRelWorkdir };
}

const VALID_MAPPING = {
  csvFields: { date: 'date', description: 'desc', amount: 'amount', currency: 'currency' },
  dateFormat: 'yyyy-MM-dd',
  amountSign: 'as-is' as const,
};

describe('import_write_mapping', () => {
  it('writes mapping.json, bumps state.updatedAt, returns ok', async () => {
    const env = await bootstrap();
    const T1 = new Date('2026-05-11T19:00:00.000Z');
    const res = await importWriteMappingExec(
      { fs: env.fs, mcpLog: env.mcpLog, clock: () => T1 },
      { slug: env.slug, mapping: VALID_MAPPING },
    );
    expect(res).toEqual({ ok: true });
    const mappingRaw = await env.fs.read(`${env.workdir}/mapping.json`);
    expect(JSON.parse(mappingRaw).dateFormat).toBe('yyyy-MM-dd');
    const state = await readState(env.fs, env.slug);
    expect(state.phase).toBe('map');
    expect(state.updatedAt).toBe('2026-05-11T19:00:00.000Z');
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain(
      '- 2026-05-11T19:00:00.000Z — map — done: amountSign=as-is, dateFormat=yyyy-MM-dd',
    );
  });

  it('appends a failed decisions line on mapping-invalid', async () => {
    const env = await bootstrap();
    const T1 = new Date('2026-05-11T19:00:00.000Z');
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog, clock: () => T1 },
        {
          slug: env.slug,
          mapping: { ...VALID_MAPPING, csvFields: { date: 'nope', description: 'desc' } },
        },
      ),
    ).rejects.toMatchObject({ rpcError: { code: -32011 } });
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain('— map — failed: -32011 mapping-invalid');
  });

  it('rejects malformed mapping with -32011 + Zod details', async () => {
    const env = await bootstrap();
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog },
        { slug: env.slug, mapping: { csvFields: {}, dateFormat: '', amountSign: 'as-is' } },
      ),
    ).rejects.toMatchObject({ rpcError: { code: -32011 } });
  });

  it('rejects "split-credit-debit" without splitCredit', async () => {
    const env = await bootstrap();
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog },
        {
          slug: env.slug,
          mapping: {
            csvFields: { date: 'date', description: 'desc' },
            dateFormat: 'yyyy-MM-dd',
            amountSign: 'split-credit-debit',
          },
        },
      ),
    ).rejects.toMatchObject({ rpcError: { code: -32011 } });
  });

  it('rejects unknown CSV header when profile.json exists', async () => {
    const env = await bootstrap();
    env.fs.files.set(
      `${env.workdir}/profile.json`,
      JSON.stringify({ headers: ['date', 'desc', 'amount'] }),
    );
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog },
        {
          slug: env.slug,
          mapping: {
            csvFields: { date: 'date', description: 'desc', amount: 'amount', currency: 'curr' },
            dateFormat: 'yyyy-MM-dd',
            amountSign: 'as-is',
          },
        },
      ),
    ).rejects.toMatchObject({
      rpcError: {
        code: -32011,
        data: { details: { unknownHeader: ['curr'] } },
      },
    });
  });

  it('falls back to source.csv headers when profile.json absent', async () => {
    const env = await bootstrap();
    env.fs.files.set(
      `${env.workdir}/source.csv`,
      'date,desc,amount,currency\n2026-01-01,Coffee,1.50,USD\n',
    );
    const res = await importWriteMappingExec(
      { fs: env.fs, mcpLog: env.mcpLog, clock: () => T0 },
      { slug: env.slug, mapping: VALID_MAPPING },
    );
    expect(res).toEqual({ ok: true });
  });

  it('rejects unknown header via source.csv fallback (no profile.json)', async () => {
    const env = await bootstrap();
    env.fs.files.set(`${env.workdir}/source.csv`, 'date,desc,amount\n2026-01-01,Coffee,1.50\n');
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog },
        {
          slug: env.slug,
          mapping: {
            csvFields: { date: 'date', description: 'desc', amount: 'amount', currency: 'curr' },
            dateFormat: 'yyyy-MM-dd',
            amountSign: 'as-is',
          },
        },
      ),
    ).rejects.toMatchObject({
      rpcError: {
        code: -32011,
        data: { details: { unknownHeader: ['curr'] } },
      },
    });
  });

  it('rejects mapping when no profile.json and no source.csv', async () => {
    const env = await bootstrap({ withSource: false });
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog },
        { slug: env.slug, mapping: VALID_MAPPING },
      ),
    ).rejects.toMatchObject({ rpcError: { code: -32011 } });
  });

  it('rejects missing workdir with -32012', async () => {
    const env = await bootstrap();
    await expect(
      importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog },
        { slug: 'does-not-exist', mapping: VALID_MAPPING },
      ),
    ).rejects.toMatchObject({ rpcError: { code: -32012 } });
  });

  it('last-write-wins: second call overwrites first', async () => {
    const env = await bootstrap();
    await importWriteMappingExec(
      { fs: env.fs, mcpLog: env.mcpLog, clock: () => T0 },
      { slug: env.slug, mapping: VALID_MAPPING },
    );
    const T2 = new Date('2026-05-11T20:00:00.000Z');
    await importWriteMappingExec(
      { fs: env.fs, mcpLog: env.mcpLog, clock: () => T2 },
      {
        slug: env.slug,
        mapping: {
          ...VALID_MAPPING,
          dateFormat: 'dd/MM/yyyy',
        },
      },
    );
    const raw = await env.fs.read(`${env.workdir}/mapping.json`);
    expect(JSON.parse(raw).dateFormat).toBe('dd/MM/yyyy');
    const state = await readState(env.fs, env.slug);
    expect(state.updatedAt).toBe('2026-05-11T20:00:00.000Z');
  });

  // SDK 1.29.0 wraps thrown McpError from registerTool callbacks into
  //   { content: [{ type: 'text', text: error.message }], isError: true }
  // (server/mcp.js:135 -> createToolError). `data` and `code` are discarded server-side;
  // only `error.message` reaches the wire. These tests pin the diagnostic onto `message`
  // so the agent receives hint + details regardless of the SDK wrap.
  describe('error payload reaches the wire via error.message', () => {
    async function runHandlerExpectingError(input: unknown): Promise<McpError> {
      const env = await bootstrap();
      env.fs.files.set(
        `${env.workdir}/profile.json`,
        JSON.stringify({ headers: ['date', 'desc', 'amount'] }),
      );
      const handler = importWriteMappingHandler({ fs: env.fs, mcpLog: env.mcpLog });
      const slug = (input as { slug?: string }).slug ?? env.slug;
      let caught: unknown = null;
      try {
        await handler({ ...(input as object), slug });
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(McpError);
      return caught as McpError;
    }

    it('unknown-header failure embeds hint + details.unknownHeader in error.message', async () => {
      const err = await runHandlerExpectingError({
        mapping: {
          csvFields: { date: 'date', description: 'desc', amount: 'amount', currency: 'curr' },
          dateFormat: 'yyyy-MM-dd',
          amountSign: 'as-is',
        },
      });
      expect(err.code).toBe(-32011);
      expect(err.message).toContain('mapping-invalid');
      expect(err.message).toContain('csvFields references unknown header(s)');
      expect(err.message).toContain('"unknownHeader":["curr"]');
      expect(err.message).toContain('"headers":["date","desc","amount"]');
    });

    it('Zod schema failure embeds Zod hint + issue details in error.message', async () => {
      const err = await runHandlerExpectingError({
        mapping: { csvFields: {}, dateFormat: '', amountSign: 'as-is' },
      });
      expect(err.code).toBe(-32011);
      expect(err.message).toContain('mapping failed Zod schema');
      // Zod issue paths land in details; we expect at least one path/message mention.
      expect(err.message).toMatch(/"path":"[^"]+"/);
      expect(err.message).toMatch(/"message":"[^"]+"/);
    });

    it('truncates oversized details but keeps reason + hint intact', async () => {
      const wideHeaders = Array.from({ length: 80 }, (_, i) => `col_${i}`);
      const env = await bootstrap();
      env.fs.files.set(`${env.workdir}/profile.json`, JSON.stringify({ headers: wideHeaders }));
      const handler = importWriteMappingHandler({ fs: env.fs, mcpLog: env.mcpLog });
      let caught: unknown = null;
      try {
        await handler({
          slug: env.slug,
          mapping: {
            csvFields: { date: 'col_0', description: 'col_1', amount: 'col_2', currency: 'nope' },
            dateFormat: 'yyyy-MM-dd',
            amountSign: 'as-is',
          },
        });
      } catch (e) {
        caught = e;
      }
      const err = caught as McpError;
      expect(err).toBeInstanceOf(McpError);
      expect(err.message).toContain('mapping-invalid');
      expect(err.message).toContain('csvFields references unknown header(s)');
      expect(err.message).toContain('"unknownHeader":["nope"]');
      expect(err.message).toContain('…(truncated)');
    });
  });

  describe('accepts JSON-stringified mapping', () => {
    it('parses a stringified mapping and writes mapping.json', async () => {
      const env = await bootstrap();
      const T1 = new Date('2026-05-11T19:00:00.000Z');
      const res = await importWriteMappingExec(
        { fs: env.fs, mcpLog: env.mcpLog, clock: () => T1 },
        { slug: env.slug, mapping: JSON.stringify(VALID_MAPPING) },
      );
      expect(res).toEqual({ ok: true });
      const written = JSON.parse(await env.fs.read(`${env.workdir}/mapping.json`));
      expect(written.dateFormat).toBe('yyyy-MM-dd');
    });

    it('rejects an unparseable string with -32011 + parseError detail', async () => {
      const env = await bootstrap();
      await expect(
        importWriteMappingExec(
          { fs: env.fs, mcpLog: env.mcpLog },
          { slug: env.slug, mapping: '{not valid json' },
        ),
      ).rejects.toMatchObject({
        rpcError: {
          code: -32011,
          data: { details: { receivedType: 'string' } },
        },
      });
    });

    it('rejects an empty string with -32011', async () => {
      const env = await bootstrap();
      await expect(
        importWriteMappingExec(
          { fs: env.fs, mcpLog: env.mcpLog },
          { slug: env.slug, mapping: '   ' },
        ),
      ).rejects.toMatchObject({
        rpcError: {
          code: -32011,
          data: { details: { receivedType: 'string', length: 0 } },
        },
      });
    });
  });

  it('handler rejects malformed top-level input with -32602', async () => {
    const handler = importWriteMappingHandler({
      fs: new MemoryFs(),
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
    });
    await expect(handler({ wrong: 'shape' })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('tool name constant', () => {
    expect(IMPORT_WRITE_MAPPING_NAME).toBe('import_write_mapping');
  });
});
