import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  IMPORT_COMMIT_NAME,
  _resetCommitQueueForTests,
  importCommitConfig,
  importCommitExec,
  importCommitHandler,
  type FxBackfillStatus,
} from '@/mcp/tools/importCommit';
import { createWorkdir, readState, writeStructured } from '@/mcp/workdir';
import type { ImportResult } from '@/import/types';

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
let counter = 0;

const SAMPLE_CSV = [
  'date,description,amount,currency,account,category',
  '2026-01-01,Coffee,-4.50,EUR,Card,Cafe',
  '2026-01-02,Salary,2500.00,EUR,Bank,Salary',
].join('\n');

const VALID_MAPPING = {
  csvFields: {
    date: 'date',
    description: 'description',
    amount: 'amount',
    currency: 'currency',
    account: 'account',
    category: 'category',
  },
  dateFormat: 'yyyy-MM-dd',
  amountSign: 'as-is' as const,
};

const HAPPY_RESULT: ImportResult = {
  ok: true,
  summary: {
    importedRows: 2,
    newAccounts: 2,
    enrichedRows: 0,
    orphanTransfers: 0,
    fxBackfillPairs: [
      { date: '2026-01-01', currency: 'EUR' },
      { date: '2026-01-02', currency: 'EUR' },
    ],
  },
};

async function bootstrap(overrides?: {
  importResult?: ImportResult;
  fxStatus?: FxBackfillStatus;
  mapping?: unknown;
  csv?: string;
  slugSuffix?: string;
}) {
  const fs = new MemoryFs();
  const sink = new MemorySink();
  const mcpLog = new McpLog(new Logger({ sink, minLevel: 'info' }));
  counter++;
  const stamp = new Date(T0.getTime() + counter * 1000);
  const r = await createWorkdir({
    fs,
    csvPath: `imports/sample-${overrides?.slugSuffix ?? counter}.csv`,
    now: stamp,
  });
  fs.files.set(`${r.vaultRelWorkdir}/source.csv`, overrides?.csv ?? SAMPLE_CSV);
  await writeStructured({
    fs,
    workdirVaultRel: r.vaultRelWorkdir,
    filename: 'mapping.json',
    data: overrides?.mapping ?? VALID_MAPPING,
  });
  const runImport = vi.fn(async (_canonical: string) => overrides?.importResult ?? HAPPY_RESULT);
  const backfillFx = vi.fn(
    async (_pairs: ReadonlyArray<{ date: string; currency: string }>) =>
      overrides?.fxStatus ?? 'ok',
  );
  return {
    deps: {
      fs,
      mcpLog,
      runImport,
      backfillFx,
      clock: () => stamp,
    },
    slug: r.slug,
    workdir: r.vaultRelWorkdir,
    sink,
    fs,
    runImport,
    backfillFx,
  };
}

describe('import_commit', () => {
  afterEach(() => {
    _resetCommitQueueForTests();
  });

  it('happy path: runs runImport, fx backfill, writes result.json, emits mcp.import.commit, state=done', async () => {
    const env = await bootstrap();
    const res = await importCommitExec(env.deps, { slug: env.slug });
    expect(res).toMatchObject({
      inserted: 2,
      skipped: 0,
      failed: 0,
      fxBackfillStatus: 'ok',
      workdirPath: env.workdir,
    });
    expect(env.runImport).toHaveBeenCalledTimes(1);
    expect(env.backfillFx).toHaveBeenCalledTimes(1);
    expect(env.fs.files.has(`${env.workdir}/result.json`)).toBe(true);
    const state = await readState(env.fs, env.slug);
    expect(state.phase).toBe('done');
    const importLog = env.sink.lines.find((l) => l.includes('mcp.import.commit'));
    expect(importLog).toBeDefined();
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain('— commit — enter: import_commit');
    expect(decisions).toMatch(/— done — done: inserted=2, skipped=0, failed=0, fx=ok, durationMs=/);
  });

  it('partial FX → fxBackfillStatus: "partial"', async () => {
    const env = await bootstrap({ fxStatus: 'partial' });
    const res = await importCommitExec(env.deps, { slug: env.slug });
    expect(res.fxBackfillStatus).toBe('partial');
  });

  it('failed FX → fxBackfillStatus: "failed"; transactions still committed', async () => {
    const env = await bootstrap({ fxStatus: 'failed' });
    const res = await importCommitExec(env.deps, { slug: env.slug });
    expect(res.fxBackfillStatus).toBe('failed');
    expect(res.inserted).toBe(2);
    const state = await readState(env.fs, env.slug);
    expect(state.phase).toBe('done');
  });

  it('pipeline failure → state.phase=error + lastError; no result.json; rejects with -32011', async () => {
    const env = await bootstrap({
      importResult: {
        ok: false,
        stage: 'validate',
        rowErrors: [{ row: 1, field: 'amount', reason: 'invalid decimal' }],
      },
    });
    await expect(importCommitExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32011 },
    });
    expect(env.fs.files.has(`${env.workdir}/result.json`)).toBe(false);
    const state = await readState(env.fs, env.slug);
    expect(state.phase).toBe('error');
    expect(state.lastError).toBe('import stage=validate');
    const decisions = env.fs.files.get(`${env.workdir}/decisions.md`)!;
    expect(decisions).toContain('— commit — failed: -32011 mapping-invalid');
  });

  it('same-slug concurrent call → -32013 phase-mismatch with inFlightSlug', async () => {
    const env = await bootstrap();
    let release: () => void = () => undefined;
    env.runImport.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve(HAPPY_RESULT);
        }),
    );
    const first = importCommitExec(env.deps, { slug: env.slug });
    await new Promise((r) => setImmediate(r));
    await expect(importCommitExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32013, data: { details: { inFlightSlug: env.slug } } },
    });
    release();
    await first;
  });

  it('different-slug concurrent call → queues + FIFO; both run sequentially', async () => {
    const envA = await bootstrap();
    const envB = await bootstrap();
    const order: string[] = [];
    let releaseA: () => void = () => undefined;
    envA.runImport.mockImplementation(
      () =>
        new Promise((resolve) => {
          order.push(`start:${envA.slug}`);
          releaseA = () => {
            order.push(`finish:${envA.slug}`);
            resolve(HAPPY_RESULT);
          };
        }),
    );
    envB.runImport.mockImplementation(async () => {
      order.push(`start:${envB.slug}`);
      order.push(`finish:${envB.slug}`);
      return HAPPY_RESULT;
    });
    const sharedDeps = {
      ...envB.deps,
      fs: envA.deps.fs,
    };
    // Build a shared fs with both workdirs:
    for (const [k, v] of envB.fs.files) sharedDeps.fs.files.set(k, v);
    for (const d of envB.fs.dirs) sharedDeps.fs.dirs.add(d);
    sharedDeps.runImport = envB.runImport;
    sharedDeps.backfillFx = envB.backfillFx;
    const first = importCommitExec(envA.deps, { slug: envA.slug });
    await new Promise((r) => setImmediate(r));
    const second = importCommitExec(sharedDeps, { slug: envB.slug });
    await new Promise((r) => setImmediate(r));
    releaseA();
    await Promise.all([first, second]);
    expect(order[0]).toBe(`start:${envA.slug}`);
    expect(order[1]).toBe(`finish:${envA.slug}`);
    expect(order[2]).toBe(`start:${envB.slug}`);
    expect(order[3]).toBe(`finish:${envB.slug}`);
  });

  it('workdir missing → -32012', async () => {
    const env = await bootstrap();
    await expect(importCommitExec(env.deps, { slug: 'does-not-exist' })).rejects.toMatchObject({
      rpcError: { code: -32012 },
    });
  });

  it('mapping missing → -32011', async () => {
    const env = await bootstrap();
    env.fs.files.delete(`${env.workdir}/mapping.json`);
    await expect(importCommitExec(env.deps, { slug: env.slug })).rejects.toMatchObject({
      rpcError: { code: -32011 },
    });
  });

  it('handler rejects malformed input with -32602', async () => {
    const handler = importCommitHandler({
      fs: new MemoryFs(),
      mcpLog: new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' })),
      runImport: async () => HAPPY_RESULT,
      backfillFx: async () => 'ok',
    });
    await expect(handler({ wrong: 'shape' })).rejects.toMatchObject({
      rpcError: { code: -32602 },
    });
  });

  it('confirmation-gated annotation present', () => {
    expect(IMPORT_COMMIT_NAME).toBe('import_commit');
    const cfg = importCommitConfig();
    expect((cfg.annotations as { requireConfirmation?: boolean }).requireConfirmation).toBe(true);
    expect((cfg.annotations as { destructiveHint?: boolean }).destructiveHint).toBe(true);
    void importCommitHandler;
  });
});
