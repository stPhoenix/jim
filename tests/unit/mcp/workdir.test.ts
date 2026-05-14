import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import {
  McpFsError,
  appendClassifications,
  appendDecision,
  createWorkdir,
  parseStateMarkdown,
  readState,
  recordDecisionFromError,
  resolveCsvPath,
  slugFor,
  workdirRoot,
  workdirVaultRel,
  writeState,
  writeStructured,
} from '@/mcp/workdir';
import { mappingInvalid } from '@/mcp/errors';
import { ImportStateSchema } from '@/mcp/schemas';

class MemoryFs implements FileAdapterLike {
  files = new Map<string, string>();
  dirs = new Set<string>();
  events: Array<{ op: string; path: string }> = [];

  async exists(path: string): Promise<boolean> {
    return this.files.has(path) || this.dirs.has(path);
  }
  async mkdir(path: string): Promise<void> {
    this.dirs.add(path);
    this.events.push({ op: 'mkdir', path });
  }
  async read(path: string): Promise<string> {
    const v = this.files.get(path);
    if (v === undefined) throw new Error(`missing ${path}`);
    return v;
  }
  async write(path: string, data: string): Promise<void> {
    this.files.set(path, data);
    this.events.push({ op: 'write', path });
  }
  async append(path: string, data: string): Promise<void> {
    this.files.set(path, (this.files.get(path) ?? '') + data);
    this.events.push({ op: 'append', path });
  }
  async remove(path: string): Promise<void> {
    this.files.delete(path);
    this.events.push({ op: 'remove', path });
  }
  async rename(from: string, to: string): Promise<void> {
    const v = this.files.get(from);
    if (v === undefined) throw new Error(`rename missing ${from}`);
    this.files.delete(from);
    this.files.set(to, v);
    this.events.push({ op: 'rename', path: `${from}->${to}` });
  }
  async stat(path: string): Promise<{ size: number } | null> {
    const v = this.files.get(path);
    return v === undefined ? null : { size: v.length };
  }
}

const T = new Date('2026-05-11T18:30:42.000Z');

describe('resolveCsvPath', () => {
  it.each([
    ['..', 'traversal'],
    ['../etc', 'traversal'],
    ['vault/../escape', 'traversal'],
    ['', 'empty'],
  ])('rejects %s', (rel, _kind) => {
    expect(() => resolveCsvPath(rel)).toThrow(McpFsError);
  });

  it.each(['./safe', 'safe/sub', 'imports/bank.csv'])('accepts vault-relative %s', (rel) => {
    const r = resolveCsvPath(rel);
    expect(r.kind).toBe('vaultRel');
    if (r.kind === 'vaultRel') {
      expect(r.vaultRel).not.toContain('..');
      expect(r.vaultRel.length).toBeGreaterThan(0);
    }
  });

  it.each(['/etc/passwd', '/tmp/file.csv', '/home/user/exports/bank.csv'])(
    'accepts absolute POSIX %s',
    (abs) => {
      const r = resolveCsvPath(abs);
      expect(r.kind).toBe('absolute');
      if (r.kind === 'absolute') {
        expect(r.abs).toBe(abs);
        expect(r.original).toBe(abs);
      }
    },
  );

  it.each(['C:\\windows\\file.csv', 'D:/data/exports.csv'])(
    'accepts absolute Windows %s',
    (abs) => {
      const r = resolveCsvPath(abs);
      expect(r.kind).toBe('absolute');
    },
  );
});

describe('slugFor', () => {
  it('produces deterministic kebab-case + timestamp slug', () => {
    expect(slugFor('Bank Export.csv', T)).toBe('bank-export-2026-05-11-183042');
    expect(slugFor('imports/Foo bar.CSV', T)).toBe('foo-bar-2026-05-11-183042');
    expect(slugFor('🌀🌀🌀.csv', T)).toBe('csv-2026-05-11-183042');
  });
});

describe('createWorkdir', () => {
  it('seeds state.md with phase=init and ISO timestamps', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    expect(r.slug).toBe('bank-2026-05-11-183042');
    expect(r.vaultRelWorkdir).toBe(`${workdirRoot()}/bank-2026-05-11-183042`);
    const state = await readState(fs, r.slug);
    expect(state.phase).toBe('init');
    expect(state.csvPath).toBe('imports/bank.csv');
    expect(state.startedAt).toBe('2026-05-11T18:30:42.000Z');
    expect(state.updatedAt).toBe('2026-05-11T18:30:42.000Z');
  });

  it('uses -2 / -3 suffix on slug collision', async () => {
    const fs = new MemoryFs();
    const a = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const b = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const c = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    expect(a.slug).toBe('bank-2026-05-11-183042');
    expect(b.slug).toBe('bank-2026-05-11-183042-2');
    expect(c.slug).toBe('bank-2026-05-11-183042-3');
  });

  it('rejects path-traversal csv paths', async () => {
    const fs = new MemoryFs();
    await expect(createWorkdir({ fs, csvPath: '../escape.csv', now: T })).rejects.toBeInstanceOf(
      McpFsError,
    );
  });

  it('stores absolute csv path verbatim in state.md', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: '/tmp/external/bank.csv', now: T });
    const state = await readState(fs, r.slug);
    expect(state.csvPath).toBe('/tmp/external/bank.csv');
    expect(r.slug).toBe('bank-2026-05-11-183042');
  });

  it('seeds decisions.md alongside state.md with header + init line', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const path = `${r.vaultRelWorkdir}/decisions.md`;
    expect(fs.files.has(path)).toBe(true);
    const body = fs.files.get(path)!;
    expect(body).toContain(`# Decisions — ${r.slug}`);
    expect(body).toContain(
      `- 2026-05-11T18:30:42.000Z — init — created workdir, slug=${r.slug}, csvPath=imports/bank.csv`,
    );
  });
});

describe('appendDecision', () => {
  it('appends a new line preserving previous content', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const before = fs.files.get(`${r.vaultRelWorkdir}/decisions.md`)!;
    await appendDecision(fs, r.slug, {
      phase: 'map',
      message: 'done: amountSign=invert',
      now: new Date('2026-05-11T18:31:00.000Z'),
    });
    const after = fs.files.get(`${r.vaultRelWorkdir}/decisions.md`)!;
    expect(after.startsWith(before)).toBe(true);
    expect(after).toContain('- 2026-05-11T18:31:00.000Z — map — done: amountSign=invert\n');
  });

  it('writes header + line when file is absent', async () => {
    const fs = new MemoryFs();
    fs.dirs.add('jim/imports/missing-2026');
    await appendDecision(fs, 'missing-2026', {
      phase: 'inspect',
      message: 'recovered',
      now: T,
    });
    const body = fs.files.get('jim/imports/missing-2026/decisions.md')!;
    expect(body).toContain('# Decisions — missing-2026');
    expect(body).toContain('- 2026-05-11T18:30:42.000Z — inspect — recovered');
  });

  it('flattens newlines in the message to single spaces', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await appendDecision(fs, r.slug, {
      phase: 'map',
      message: 'multi\nline\nmessage',
      now: new Date('2026-05-11T18:31:00.000Z'),
    });
    const body = fs.files.get(`${r.vaultRelWorkdir}/decisions.md`)!;
    expect(body).toContain('multi line message');
    expect(body.split('\n').filter((l) => l.startsWith('- '))).toHaveLength(2);
  });
});

describe('recordDecisionFromError', () => {
  it('writes a failed line with the McpFsError code + reason + hint', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const err = new McpFsError(mappingInvalid({ hint: 'bad mapping' }));
    await recordDecisionFromError(fs, r.slug, 'map', err, new Date('2026-05-11T18:31:00.000Z'));
    const body = fs.files.get(`${r.vaultRelWorkdir}/decisions.md`)!;
    expect(body).toContain('— map — failed: -32011 mapping-invalid (bad mapping)');
  });

  it('populates state.lastError with reason+hint when not already set', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const err = new McpFsError(mappingInvalid({ hint: 'bad mapping' }));
    await recordDecisionFromError(fs, r.slug, 'map', err, new Date('2026-05-11T18:31:00.000Z'));
    const state = await readState(fs, r.slug);
    expect(state.lastError).toBe('-32011 mapping-invalid (bad mapping)');
  });

  it('does not overwrite an explicit lastError already on state', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await writeState(fs, r.slug, { lastError: 'pipeline rejected stage=validate' }, T);
    const err = new McpFsError(mappingInvalid({ hint: 'irrelevant' }));
    await recordDecisionFromError(fs, r.slug, 'commit', err, T);
    const state = await readState(fs, r.slug);
    expect(state.lastError).toBe('pipeline rejected stage=validate');
  });

  it('writes a failed line for non-McpFsError throws', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await recordDecisionFromError(
      fs,
      r.slug,
      'commit',
      new Error('boom'),
      new Date('2026-05-11T18:31:00.000Z'),
    );
    const body = fs.files.get(`${r.vaultRelWorkdir}/decisions.md`)!;
    expect(body).toContain('— commit — failed: error boom');
  });

  it('swallows secondary errors so it never masks the original', async () => {
    const failingFs: FileAdapterLike = {
      exists: async () => false,
      mkdir: async () => undefined,
      read: async () => '',
      write: async () => {
        throw new Error('disk full');
      },
      append: async () => undefined,
      remove: async () => undefined,
      rename: async () => undefined,
      stat: async () => null,
    };
    await expect(
      recordDecisionFromError(failingFs, 'no-slug', 'init', new Error('boom'), T),
    ).resolves.toBeUndefined();
  });
});

describe('writeStructured atomicity', () => {
  it('emits write-temp → rename in order', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    const steps: Array<{ step: string; path: string }> = [];
    await writeStructured({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      filename: 'mapping.json',
      data: { foo: 1 },
      onSteps: (step, path) => steps.push({ step, path }),
    });
    const order = steps.map((s) => s.step);
    expect(order).toEqual(['write-temp', 'flush', 'rename']);
    expect(steps[0].path).toMatch(/mapping\.json\.tmp$/);
    expect(steps[2].path).toMatch(/mapping\.json$/);
    expect(await fs.exists(`${r.vaultRelWorkdir}/mapping.json`)).toBe(true);
    expect(await fs.exists(`${r.vaultRelWorkdir}/mapping.json.tmp`)).toBe(false);
  });

  it('overwrites an existing file via temp + rename', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await writeStructured({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      filename: 'profile.json',
      data: { v: 1 },
    });
    await writeStructured({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      filename: 'profile.json',
      data: { v: 2 },
    });
    const raw = await fs.read(`${r.vaultRelWorkdir}/profile.json`);
    expect(JSON.parse(raw)).toEqual({ v: 2 });
  });
});

describe('appendClassifications', () => {
  it('appends to existing classifications.jsonl', async () => {
    const fs = new MemoryFs();
    const r = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
    await appendClassifications({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      lines: ['{"rowIndex":0,"category":"Groceries"}'],
    });
    await appendClassifications({
      fs,
      workdirVaultRel: r.vaultRelWorkdir,
      lines: ['{"rowIndex":1,"category":"Salary"}'],
    });
    const raw = await fs.read(`${r.vaultRelWorkdir}/classifications.jsonl`);
    expect(raw.trim().split('\n')).toHaveLength(2);
  });
});

describe('readState + writeState', () => {
  it('parses + writes phase-table state.md; preserves free-text trailer', async () => {
    const raw = [
      '# Import state — sample',
      '',
      '- jimApiVersion: 1.1',
      '- slug: sample-20260511',
      '- csvPath: imports/sample.csv',
      '- workdir: jim/imports/sample-20260511',
      '- startedAt: 2026-05-11T18:30:42.000Z',
      '- updatedAt: 2026-05-11T18:30:42.000Z',
      '',
      '## Phases',
      '',
      '| phase | status | note | updatedAt |',
      '|-------|--------|------|-----------|',
      '| init | active |  | 2026-05-11T18:30:42.000Z |',
      '',
      '## Notes',
      'agent-authored trailer',
    ].join('\n');
    const fs = new MemoryFs();
    await fs.mkdir(workdirVaultRel('sample-20260511'));
    await fs.write(`${workdirVaultRel('sample-20260511')}/state.md`, raw);
    const parsed = await readState(fs, 'sample-20260511');
    expect(parsed.phase).toBe('init');
    const later = new Date('2026-05-11T19:00:00.000Z');
    const next = await writeState(
      fs,
      'sample-20260511',
      { phase: 'classify', classifyCursor: { row: 5, total: 17 }, note: 'batch 1/4' },
      later,
    );
    expect(next.phase).toBe('classify');
    expect(next.classifyCursor).toEqual({ row: 5, total: 17 });
    expect(next.updatedAt).toBe('2026-05-11T19:00:00.000Z');
    const after = await fs.read(`${workdirVaultRel('sample-20260511')}/state.md`);
    expect(after).toContain('## Notes');
    expect(after).toContain('agent-authored trailer');
    expect(after).toContain('- classifyCursor: row 5, total 17');
    expect(after).toContain('- updatedAt: 2026-05-11T19:00:00.000Z');
    expect(after).toContain('| init | done |');
    expect(after).toContain('| classify | active | batch 1/4 | 2026-05-11T19:00:00.000Z |');
  });

  it('rejects malformed state.md with McpFsError', () => {
    expect(() => parseStateMarkdown('# nothing here')).toThrow(McpFsError);
    expect(() =>
      parseStateMarkdown(
        '# x\n\n## Phases\n\n| phase | status | note | updatedAt |\n|---|---|---|---|\n| maybe | active |  | t |',
      ),
    ).toThrow(McpFsError);
  });

  it('missing workdir surfaces workdir-missing -32012', async () => {
    const fs = new MemoryFs();
    await expect(readState(fs, 'does-not-exist')).rejects.toMatchObject({
      rpcError: { code: -32012, data: { reason: 'workdir-missing' } },
    });
  });
});

describe('schema sanity', () => {
  it('ImportStateSchema accepts the seeded shape', () => {
    const parsed = ImportStateSchema.safeParse({
      jimApiVersion: '1.1',
      slug: 's',
      csvPath: 'a.csv',
      workdir: 'jim/imports/s',
      phase: 'init',
      startedAt: '2026-05-11T00:00:00Z',
      updatedAt: '2026-05-11T00:00:00Z',
    });
    expect(parsed.success).toBe(true);
  });
});
