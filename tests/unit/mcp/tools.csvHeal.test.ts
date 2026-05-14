import { beforeEach, describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import { z } from 'zod';
import {
  CSV_CHANGE_DELIMITER_NAME,
  CSV_DROP_COLUMNS_NAME,
  CSV_DROP_ROWS_NAME,
  CSV_NORMALIZE_ENCODING_NAME,
  CSV_RENAME_HEADERS_NAME,
  CSV_SET_CELLS_NAME,
  csvChangeDelimiterExec,
  csvDropColumnsExec,
  csvDropRowsExec,
  csvNormalizeEncodingExec,
  csvRenameHeadersExec,
  csvSetCellsExec,
  formatZodHint,
} from '@/mcp/tools/csvHeal';
import { createWorkdir, McpFsError, writeState } from '@/mcp/workdir';
import type { ImportPhase } from '@/mcp/schemas';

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

async function seed(opts: {
  csv: string;
  classifications?: string;
  dryrunReport?: string;
  phase?: ImportPhase;
}): Promise<{
  fs: MemoryFs;
  slug: string;
  workdir: string;
  deps: {
    fs: MemoryFs;
    mcpLog: McpLog;
    clock: () => Date;
  };
}> {
  const fs = new MemoryFs();
  const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
  const created = await createWorkdir({ fs, csvPath: 'imports/bank.csv', now: T });
  fs.files.set(`${created.vaultRelWorkdir}/source.csv`, opts.csv);
  if (opts.classifications !== undefined) {
    fs.files.set(`${created.vaultRelWorkdir}/classifications.jsonl`, opts.classifications);
  }
  if (opts.dryrunReport !== undefined) {
    fs.files.set(`${created.vaultRelWorkdir}/dryrun-report.json`, opts.dryrunReport);
  }
  if (opts.phase !== undefined && opts.phase !== 'init') {
    await writeState(fs, created.slug, { phase: opts.phase }, T);
  }
  return {
    fs,
    slug: created.slug,
    workdir: created.vaultRelWorkdir,
    deps: { fs, mcpLog, clock: () => T },
  };
}

describe('csv_normalize_encoding', () => {
  it('strips a UTF-8 BOM from source.csv', async () => {
    const { deps, slug, workdir } = await seed({
      csv: '﻿date,desc\n2026-01-01,Coffee\n',
      phase: 'inspect',
    });
    const r = await csvNormalizeEncodingExec(deps, { slug });
    expect((r.changes as { bomStripped: boolean }).bomStripped).toBe(true);
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('date,desc\n2026-01-01,Coffee\n');
  });

  it('is a no-op when no BOM is present', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'date,desc\n2026-01-01,Coffee\n',
      phase: 'inspect',
    });
    const r = await csvNormalizeEncodingExec(deps, { slug });
    expect((r.changes as { bomStripped: boolean }).bomStripped).toBe(false);
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('date,desc\n2026-01-01,Coffee\n');
  });

  it('clears lastError and removes dryrun-report.json after stripping BOM', async () => {
    const { deps, slug, workdir, fs } = await seed({
      csv: '﻿date,desc\n2026-01-01,Coffee\n',
      dryrunReport: '{"old":"report"}',
      phase: 'dryrun',
    });
    await writeState(fs, slug, { lastError: 'previous failure' }, T);
    await csvNormalizeEncodingExec(deps, { slug });
    expect(fs.files.has(`${workdir}/dryrun-report.json`)).toBe(false);
    const state = fs.files.get(`${workdir}/state.md`)!;
    expect(state).not.toContain('lastError:');
    expect(state).toContain('healed: csv_normalize_encoding');
    const decisions = fs.files.get(`${workdir}/decisions.md`)!;
    expect(decisions).toContain('— heal-done: csv_normalize_encoding');
  });
});

describe('csv_change_delimiter', () => {
  it('rewrites a ; csv to , and quotes cells containing commas', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'date;desc\n2026-01-01;Acme, Inc\n',
      phase: 'inspect',
    });
    const r = await csvChangeDelimiterExec(deps, { slug, to: ',' });
    expect((r.changes as { from: string; to: string }).from).toBe(';');
    const out = deps.fs.files.get(`${workdir}/source.csv`)!;
    expect(out.split('\n')[0]).toBe('date,desc');
    expect(out).toContain('"Acme, Inc"');
  });

  it('no-op when to === current delimiter', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'date,desc\n2026-01-01,Coffee\n',
      phase: 'inspect',
    });
    const r = await csvChangeDelimiterExec(deps, { slug, to: ',' });
    expect((r.changes as { noop: boolean }).noop).toBe(true);
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('date,desc\n2026-01-01,Coffee\n');
  });

  it('preserves quoted cells with embedded newlines round-trip', async () => {
    const { deps, slug } = await seed({
      csv: 'date;desc\n2026-01-01;"line1\nline2"\n',
      phase: 'inspect',
    });
    const r = await csvChangeDelimiterExec(deps, { slug, to: ',' });
    expect(r.rowCount).toBe(1);
  });
});

describe('csv_rename_headers', () => {
  it('renames headers, preserves column order and row values', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'Date,Memo,Amount\n2026-01-01,Coffee,4.50\n',
      phase: 'inspect',
    });
    const r = await csvRenameHeadersExec(deps, {
      slug,
      renames: [
        { from: 'Date', to: 'date' },
        { from: 'Memo', to: 'description' },
      ],
    });
    expect(r.headers).toEqual(['date', 'description', 'Amount']);
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe(
      'date,description,Amount\n2026-01-01,Coffee,4.50\n',
    );
  });

  it('rejects rename whose target collides with an existing column', async () => {
    const { deps, slug } = await seed({
      csv: 'a,b\n1,2\n',
      phase: 'inspect',
    });
    await expect(
      csvRenameHeadersExec(deps, { slug, renames: [{ from: 'a', to: 'b' }] }),
    ).rejects.toMatchObject({ rpcError: { code: -32602 } });
  });

  it('rejects unknown source headers', async () => {
    const { deps, slug } = await seed({
      csv: 'a,b\n1,2\n',
      phase: 'inspect',
    });
    await expect(
      csvRenameHeadersExec(deps, { slug, renames: [{ from: 'missing', to: 'x' }] }),
    ).rejects.toBeInstanceOf(McpFsError);
  });
});

describe('csv_drop_rows', () => {
  it('drops rows and shifts classifications', async () => {
    const csv = 'date,desc\n2026-01-01,a\n2026-01-02,b\n2026-01-03,c\n2026-01-04,d\n2026-01-05,e\n';
    const classifications =
      [
        { rowIndex: 0, category: 'Food' },
        { rowIndex: 1, category: 'Food' },
        { rowIndex: 2, category: 'Food' },
        { rowIndex: 3, category: 'Food' },
        { rowIndex: 4, category: 'Food' },
      ]
        .map((c) => JSON.stringify(c))
        .join('\n') + '\n';
    const { deps, slug, workdir, fs } = await seed({
      csv,
      classifications,
      phase: 'classify',
    });
    const r = await csvDropRowsExec(deps, { slug, rowIndices: [1, 3] });
    expect(r.rowCount).toBe(3);
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe(
      'date,desc\n2026-01-01,a\n2026-01-03,c\n2026-01-05,e\n',
    );
    const lines = fs.files
      .get(`${workdir}/classifications.jsonl`)!
      .split('\n')
      .filter((l) => l.length > 0)
      .map((l) => JSON.parse(l) as { rowIndex: number });
    expect(lines.map((l) => l.rowIndex)).toEqual([0, 1, 2]);
    expect((r.changes as { droppedClassifications: number }).droppedClassifications).toBe(2);
    expect((r.changes as { shiftedClassifications: number }).shiftedClassifications).toBe(2);
  });

  it('rejects out-of-range indices', async () => {
    const { deps, slug } = await seed({
      csv: 'date,desc\n2026-01-01,a\n',
      phase: 'inspect',
    });
    await expect(csvDropRowsExec(deps, { slug, rowIndices: [5] })).rejects.toMatchObject({
      rpcError: {
        code: -32602,
        data: {
          hint: 'rowIndices out of range: [5] exceed maxRowIndex=0',
          details: { maxRowIndex: 0 },
        },
      },
    });
  });

  it('no-op on empty rowIndices', async () => {
    const { deps, slug, workdir, fs } = await seed({
      csv: 'date,desc\n2026-01-01,a\n',
      phase: 'inspect',
    });
    const before = fs.files.get(`${workdir}/source.csv`);
    const r = await csvDropRowsExec(deps, { slug, rowIndices: [] });
    expect((r.changes as { noop: boolean }).noop).toBe(true);
    expect(fs.files.get(`${workdir}/source.csv`)).toBe(before);
  });

  it('dedupes duplicate indices in input', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'date,desc\n2026-01-01,a\n2026-01-02,b\n',
      phase: 'inspect',
    });
    await csvDropRowsExec(deps, { slug, rowIndices: [0, 0] });
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('date,desc\n2026-01-02,b\n');
  });

  it('deletes stale dryrun-report.json on drop', async () => {
    const { deps, slug, workdir, fs } = await seed({
      csv: 'date,desc\n2026-01-01,a\n2026-01-02,b\n',
      dryrunReport: '{"stale":true}',
      phase: 'dryrun',
    });
    await csvDropRowsExec(deps, { slug, rowIndices: [0] });
    expect(fs.files.has(`${workdir}/dryrun-report.json`)).toBe(false);
  });
});

describe('csv_set_cells', () => {
  it('edits a single cell and round-trips', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'date,amount\n2026-01-01,bad\n',
      phase: 'dryrun',
    });
    await csvSetCellsExec(deps, {
      slug,
      edits: [{ rowIndex: 0, column: 'amount', value: '4.50' }],
    });
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('date,amount\n2026-01-01,4.50\n');
  });

  it('rejects unknown column', async () => {
    const { deps, slug } = await seed({
      csv: 'date,desc\n2026-01-01,a\n',
      phase: 'inspect',
    });
    await expect(
      csvSetCellsExec(deps, {
        slug,
        edits: [{ rowIndex: 0, column: 'missing', value: 'x' }],
      }),
    ).rejects.toMatchObject({ rpcError: { code: -32602 } });
  });

  it('rejects duplicate (rowIndex, column) in one batch', async () => {
    const { deps, slug } = await seed({
      csv: 'date,desc\n2026-01-01,a\n',
      phase: 'inspect',
    });
    await expect(
      csvSetCellsExec(deps, {
        slug,
        edits: [
          { rowIndex: 0, column: 'desc', value: 'x' },
          { rowIndex: 0, column: 'desc', value: 'y' },
        ],
      }),
    ).rejects.toMatchObject({ rpcError: { code: -32602 } });
  });

  it('allows empty value (blank cell)', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'date,desc\n2026-01-01,old\n',
      phase: 'inspect',
    });
    await csvSetCellsExec(deps, {
      slug,
      edits: [{ rowIndex: 0, column: 'desc', value: '' }],
    });
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('date,desc\n2026-01-01,\n');
  });
});

describe('csv_drop_columns', () => {
  it('drops a trailing empty column from a column-count-mismatched CSV (init phase)', async () => {
    // 8 quoted headers; data rows have 9 fields (trailing comma) — leo's real-world failure.
    const csv =
      '"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\r\n' +
      'MasterCard,5415,7/18/2025,,"FOOD BASICS",,-17.93,,\r\n' +
      'MasterCard,5415,7/21/2025,,"DOLLARS MART",,-8.48,,\r\n';
    const { deps, slug, workdir } = await seed({ csv, phase: 'init' });
    const r = await csvDropColumnsExec(deps, { slug, columnIndices: [8] });
    expect((r.changes as { columnsBefore: number; columnsAfter: number }).columnsBefore).toBe(9);
    expect((r.changes as { columnsAfter: number }).columnsAfter).toBe(8);
    expect(r.headers).toHaveLength(8);
    expect(r.headers[2]).toBe('Transaction Date');
    expect(r.rowCount).toBe(2);
    const out = deps.fs.files.get(`${workdir}/source.csv`)!;
    expect(out.split('\n')[0]).toBe(
      'Account Type,Account Number,Transaction Date,Cheque Number,Description 1,Description 2,CAD$,USD$',
    );
  });

  it('drops multiple columns by index', async () => {
    const { deps, slug, workdir } = await seed({
      csv: 'a,b,c,d\n1,2,3,4\n5,6,7,8\n',
      phase: 'inspect',
    });
    const r = await csvDropColumnsExec(deps, { slug, columnIndices: [1, 3] });
    expect(r.headers).toEqual(['a', 'c']);
    expect(r.rowCount).toBe(2);
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe('a,c\n1,3\n5,7\n');
  });

  it('rejects columnIndices beyond max row width', async () => {
    const { deps, slug } = await seed({
      csv: 'a,b,c\n1,2,3\n',
      phase: 'inspect',
    });
    await expect(csvDropColumnsExec(deps, { slug, columnIndices: [99] })).rejects.toMatchObject({
      rpcError: {
        code: -32602,
        data: {
          hint: 'columnIndices out of range: [99] exceed maxColumnIndex=2',
          details: { maxColumnIndex: 2 },
        },
      },
    });
  });

  it('rolls back when the post-drop CSV still fails strict parse', async () => {
    // After dropping col 0, headers = ['b'] but rows have 2 fields → strict parse FieldMismatch.
    const csv = 'a,b\n1,2,3\n';
    const { deps, slug, workdir } = await seed({ csv, phase: 'inspect' });
    await expect(csvDropColumnsExec(deps, { slug, columnIndices: [0] })).rejects.toMatchObject({
      rpcError: { code: -32010 },
    });
    expect(deps.fs.files.get(`${workdir}/source.csv`)).toBe(csv);
  });

  it('rejects when phase is commit or done', async () => {
    for (const phase of ['commit', 'done'] as const) {
      const { deps, slug } = await seed({
        csv: 'a,b\n1,2\n',
        phase,
      });
      await expect(csvDropColumnsExec(deps, { slug, columnIndices: [1] })).rejects.toMatchObject({
        rpcError: { code: -32013 },
      });
    }
  });

  it('leaves mapping.json + phase intact when dropped column is not referenced', async () => {
    const { deps, slug, workdir, fs } = await seed({
      csv: 'date,desc,amount,extra\n2026-01-01,a,1,x\n',
      phase: 'map',
    });
    fs.files.set(
      `${workdir}/mapping.json`,
      JSON.stringify({
        csvFields: { date: 'date', description: 'desc', amount: 'amount' },
        dateFormat: 'yyyy-MM-dd',
        amountSign: 'as-is',
      }),
    );
    const r = await csvDropColumnsExec(deps, { slug, columnIndices: [3] });
    expect((r.changes as { mappingInvalidated: boolean }).mappingInvalidated).toBe(false);
    expect((r.changes as { mappingHeadersAffected: string[] }).mappingHeadersAffected).toEqual([]);
    expect(fs.files.has(`${workdir}/mapping.json`)).toBe(true);
    const state = fs.files.get(`${workdir}/state.md`)!;
    expect(state).toContain('| map | active |');
    expect(state).not.toContain('| inspect | active |');
  });

  it('invalidates mapping.json + regresses phase to inspect when dropped column is referenced', async () => {
    const { deps, slug, workdir, fs } = await seed({
      csv: 'date,desc,amount,currency\n2026-01-01,a,1,USD\n',
      phase: 'map',
    });
    fs.files.set(
      `${workdir}/mapping.json`,
      JSON.stringify({
        csvFields: { date: 'date', description: 'desc', amount: 'amount', currency: 'currency' },
        dateFormat: 'yyyy-MM-dd',
        amountSign: 'as-is',
      }),
    );
    const r = await csvDropColumnsExec(deps, { slug, columnIndices: [3] });
    expect((r.changes as { mappingInvalidated: boolean }).mappingInvalidated).toBe(true);
    expect((r.changes as { mappingHeadersAffected: string[] }).mappingHeadersAffected).toEqual([
      'currency',
    ]);
    expect(fs.files.has(`${workdir}/mapping.json`)).toBe(false);
    const state = fs.files.get(`${workdir}/state.md`)!;
    expect(state).toContain('| inspect | active |');
    expect(state).toContain('csv_drop_columns invalidated mapping');
    const decisions = fs.files.get(`${workdir}/decisions.md`)!;
    expect(decisions).toContain(
      '— inspect — heal-regressed: mapping invalidated, headers=currency',
    );
  });

  it('detects splitCredit credit/debit columns as referenced', async () => {
    const { deps, slug, workdir, fs } = await seed({
      csv: 'date,desc,credit_col,debit_col\n2026-01-01,a,10,0\n',
      phase: 'map',
    });
    fs.files.set(
      `${workdir}/mapping.json`,
      JSON.stringify({
        csvFields: { date: 'date', description: 'desc' },
        dateFormat: 'yyyy-MM-dd',
        amountSign: 'split-credit-debit',
        splitCredit: { credit: 'credit_col', debit: 'debit_col' },
      }),
    );
    const r = await csvDropColumnsExec(deps, { slug, columnIndices: [2] });
    expect((r.changes as { mappingInvalidated: boolean }).mappingInvalidated).toBe(true);
    expect((r.changes as { mappingHeadersAffected: string[] }).mappingHeadersAffected).toEqual([
      'credit_col',
    ]);
  });
});

describe('csv heal phase gate', () => {
  for (const phase of ['commit', 'done'] as const) {
    it(`rejects heal calls when phase is ${phase}`, async () => {
      const { deps, slug } = await seed({
        csv: 'date,desc\n2026-01-01,a\n',
        phase,
      });
      await expect(csvNormalizeEncodingExec(deps, { slug })).rejects.toMatchObject({
        rpcError: { code: -32013 },
      });
    });
  }

  it('accepts heal calls from active phases (including init)', async () => {
    for (const phase of [
      'init',
      'inspect',
      'map',
      'classify',
      'dryrun',
      'review',
      'error',
    ] as const) {
      const { deps, slug } = await seed({
        csv: 'date,desc\n2026-01-01,a\n',
        phase,
      });
      const r = await csvNormalizeEncodingExec(deps, { slug });
      expect(r.ok).toBe(true);
    }
  });
});

describe('formatZodHint', () => {
  it('formats first issue with path, expected, and received', () => {
    const schema = z.object({ rowIndices: z.array(z.number().int()).min(1) });
    const result = schema.safeParse({ rowIndices: ['x'] });
    expect(result.success).toBe(false);
    if (result.success) return;
    const hint = formatZodHint('csv_drop_rows', result.error.issues);
    expect(hint).toContain('csv_drop_rows');
    expect(hint).toContain('rowIndices.0');
    expect(hint).toMatch(/expected number/i);
    expect(hint).toMatch(/got string/i);
  });

  it('uses (root) when path is empty', () => {
    const schema = z.string();
    const result = schema.safeParse(42);
    if (result.success) return;
    const hint = formatZodHint('csv_drop_rows', result.error.issues);
    expect(hint).toContain('(root)');
  });
});

describe('csv heal tool name constants', () => {
  it('expose stable tool names', () => {
    expect(CSV_NORMALIZE_ENCODING_NAME).toBe('csv_normalize_encoding');
    expect(CSV_CHANGE_DELIMITER_NAME).toBe('csv_change_delimiter');
    expect(CSV_RENAME_HEADERS_NAME).toBe('csv_rename_headers');
    expect(CSV_DROP_ROWS_NAME).toBe('csv_drop_rows');
    expect(CSV_DROP_COLUMNS_NAME).toBe('csv_drop_columns');
    expect(CSV_SET_CELLS_NAME).toBe('csv_set_cells');
  });
});

beforeEach(() => {
  // no-op
});
