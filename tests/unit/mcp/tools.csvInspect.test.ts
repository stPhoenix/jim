import { describe, expect, it } from 'vitest';
import type { FileAdapterLike } from '@/adapters/vaultFileSink';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import { McpLog } from '@/mcp/logging';
import {
  CSV_INSPECT_NAME,
  csvInspectExec,
  detectDelimiter,
  detectEncoding,
} from '@/mcp/tools/csvInspect';
import { McpFsError, type ResolvedCsvPath } from '@/mcp/workdir';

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
    if (v === undefined) throw new Error(`rename missing ${from}`);
    this.files.delete(from);
    this.files.set(to, v);
  }
  async stat(path: string): Promise<{ size: number } | null> {
    const v = this.files.get(path);
    return v === undefined ? null : { size: v.length };
  }
}

const SAMPLE_CSV = [
  'date,description,amount,currency,account,category',
  '2026-01-01,Coffee,4.50,EUR,Card,Cafe',
  '2026-01-02,Salary,-2500.00,EUR,Bank,Salary',
  '2026-01-03,Groceries,55.20,EUR,Card,Food',
  '2026-01-04,Rent,1200.00,EUR,Bank,Housing',
  '2026-01-05,Coffee,3.20,EUR,Card,Cafe',
].join('\n');

function makeDeps() {
  const fs = new MemoryFs();
  const abs = new Map<string, string>();
  const mcpLog = new McpLog(new Logger({ sink: new MemorySink(), minLevel: 'info' }));
  fs.files.set('imports/sample.csv', SAMPLE_CSV);
  return {
    fs,
    mcpLog,
    abs,
    readText: async (resolved: ResolvedCsvPath) => {
      if (resolved.kind === 'absolute') {
        const v = abs.get(resolved.abs);
        if (v === undefined) throw new Error(`missing abs ${resolved.abs}`);
        return v;
      }
      return await fs.read(resolved.vaultRel);
    },
  };
}

describe('csv_inspect', () => {
  it('rejects traversal path with -32016', async () => {
    const deps = makeDeps();
    await expect(csvInspectExec(deps, { csvPath: '../escape.csv' })).rejects.toBeInstanceOf(
      McpFsError,
    );
    try {
      await csvInspectExec(deps, { csvPath: '../escape.csv' });
    } catch (e) {
      const err = e as McpFsError;
      expect(err.rpcError.code).toBe(-32016);
    }
  });

  it('reads an absolute filesystem path via the readText branch', async () => {
    const deps = makeDeps();
    deps.abs.set('/tmp/external/bank.csv', SAMPLE_CSV);
    const p = await csvInspectExec(deps, { csvPath: '/tmp/external/bank.csv' });
    expect(p.csvPath).toBe('/tmp/external/bank.csv');
    expect(p.headers).toEqual(['date', 'description', 'amount', 'currency', 'account', 'category']);
    expect(p.rowCount).toBe(5);
  });

  it('produces byte-equal profile on two consecutive calls (determinism)', async () => {
    const deps = makeDeps();
    const a = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    const b = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('headers + rowCount + delimiter + encoding populated correctly', async () => {
    const deps = makeDeps();
    const p = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    expect(p.headers).toEqual(['date', 'description', 'amount', 'currency', 'account', 'category']);
    expect(p.rowCount).toBe(5);
    expect(p.delimiter).toBe(',');
    expect(p.encoding).toBe('utf-8');
  });

  it('date column produces dateFormatCandidates ranked', async () => {
    const deps = makeDeps();
    const p = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    const date = p.perColumn.date!;
    expect(date.typeGuess).toBe('date');
    expect(date.dateFormatCandidates[0]).toBe('yyyy-MM-dd');
  });

  it('amount column produces number type + sign analysis + currency hints', async () => {
    const deps = makeDeps();
    const p = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    const amt = p.perColumn.amount!;
    expect(amt.typeGuess).toBe('number');
    expect(amt.numericSign).toBe('mixed');
    const cur = p.perColumn.currency!;
    expect(cur.currencyHints).toContain('EUR');
  });

  it('distinctSampleValues capped at 20 + preserved in order', async () => {
    const lines = ['col'];
    for (let i = 0; i < 30; i++) lines.push(`v${i.toString().padStart(2, '0')}`);
    const deps = makeDeps();
    deps.fs.files.set('imports/many.csv', lines.join('\n'));
    const p = await csvInspectExec(deps, { csvPath: 'imports/many.csv' });
    const col = p.perColumn.col!;
    expect(col.distinctSampleValues).toHaveLength(20);
    expect(col.distinctSampleValues[0]).toBe('v00');
    expect(col.distinctSampleValues[19]).toBe('v19');
  });

  it('persists profile.json atomically when slug provided', async () => {
    const deps = makeDeps();
    deps.fs.dirs.add('jim/imports/sample-20260511');
    await csvInspectExec(deps, {
      csvPath: 'imports/sample.csv',
      slug: 'sample-20260511',
    });
    expect(deps.fs.files.has('jim/imports/sample-20260511/profile.json')).toBe(true);
    expect(deps.fs.files.has('jim/imports/sample-20260511/profile.json.tmp')).toBe(false);
  });

  it('appends an inspect done line to decisions.md when slug provided', async () => {
    const deps = makeDeps();
    deps.fs.dirs.add('jim/imports/sample-20260511');
    await csvInspectExec(deps, {
      csvPath: 'imports/sample.csv',
      slug: 'sample-20260511',
    });
    const decisions = deps.fs.files.get('jim/imports/sample-20260511/decisions.md');
    expect(decisions).toBeDefined();
    expect(decisions!).toMatch(/— inspect — done: headers=\d+, rows=\d+, delimiter=., encoding=/);
  });

  it('absorbs trailing-empty-column quirk and surfaces a warning (csv18000 shape)', async () => {
    const deps = makeDeps();
    const csv =
      '"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\r\n' +
      'MasterCard,5415,7/18/2025,,"FOOD BASICS",,-17.93,,\r\n' +
      'MasterCard,5415,7/21/2025,,"DOLLARS MART",,-8.48,,\r\n' +
      'MasterCard,5415,7/25/2025,,PAYMENT,,400.00,,\r\n';
    deps.fs.files.set('imports/csv18000.csv', csv);
    const p = await csvInspectExec(deps, { csvPath: 'imports/csv18000.csv' });
    expect(p.headers).toHaveLength(8);
    expect(p.rowCount).toBe(3);
    expect(p.warnings).toEqual(['absorbed 1 trailing empty field on 3 rows']);
  });

  it('exposes empty warnings array on clean CSVs', async () => {
    const deps = makeDeps();
    const p = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    expect(p.warnings).toEqual([]);
  });

  it('CSV_INSPECT_NAME is "csv_inspect"', () => {
    expect(CSV_INSPECT_NAME).toBe('csv_inspect');
  });

  it('suggestedMapping on sample.csv is ready and matches headers', async () => {
    const deps = makeDeps();
    const p = await csvInspectExec(deps, { csvPath: 'imports/sample.csv' });
    expect(p.mappingReadiness).toBe('ready');
    expect(p.suggestedMapping?.csvFields).toMatchObject({
      date: 'date',
      description: 'description',
      amount: 'amount',
      currency: 'currency',
      account: 'account',
    });
    expect(p.suggestedMapping?.dateFormat).toBe('yyyy-MM-dd');
    expect(p.suggestedMapping?.amountSign).toBe('as-is');
    expect(p.suggestedMapping?.defaultCurrency).toBe('EUR');
    expect(p.mappingConfidence?.date).toBe('high');
    expect(p.mappingConfidence?.amount).toBe('high');
    expect(p.suggestedDrops).toEqual([]);
  });

  it('suggestedMapping on csv18000 picks CAD$ as amount + flags empty drops', async () => {
    const deps = makeDeps();
    const csv =
      '"Account Type","Account Number","Transaction Date","Cheque Number","Description 1","Description 2","CAD$","USD$"\r\n' +
      'MasterCard,5415,7/18/2025,,"FOOD BASICS",,-17.93,\r\n' +
      'MasterCard,5415,7/21/2025,,"DOLLARS MART",,-8.48,\r\n' +
      'MasterCard,5415,7/25/2025,,PAYMENT,,400.00,\r\n';
    deps.fs.files.set('imports/csv18000.csv', csv);
    const p = await csvInspectExec(deps, { csvPath: 'imports/csv18000.csv' });
    expect(p.suggestedMapping?.csvFields.date).toBe('Transaction Date');
    expect(p.suggestedMapping?.csvFields.amount).toBe('CAD$');
    expect(p.suggestedMapping?.csvFields.account).toBe('Account Type');
    expect(p.suggestedMapping?.dateFormat).toBe('MM/dd/yyyy');
    expect(p.suggestedMapping?.amountSign).toBe('as-is');
    expect(p.suggestedMapping?.defaultCurrency).toBe('CAD');
    const droppedHeaders = (p.suggestedDrops ?? []).map((d) => d.header);
    expect(droppedHeaders).toContain('Cheque Number');
    expect(droppedHeaders).toContain('USD$');
  });

  it('suggestedMapping detects split-credit-debit when both columns present', async () => {
    const deps = makeDeps();
    const csv = [
      'date,description,credit,debit',
      '2026-01-01,Salary,2500.00,',
      '2026-01-02,Coffee,,4.50',
      '2026-01-03,Rent,,1200.00',
    ].join('\n');
    deps.fs.files.set('imports/split.csv', csv);
    const p = await csvInspectExec(deps, { csvPath: 'imports/split.csv' });
    expect(p.suggestedMapping?.amountSign).toBe('split-credit-debit');
    expect(p.suggestedMapping?.splitCredit).toEqual({ credit: 'credit', debit: 'debit' });
    expect(p.suggestedMapping?.csvFields.amount).toBeUndefined();
  });

  it('mappingReadiness is incomplete when description is missing', async () => {
    const deps = makeDeps();
    const csv = ['date,amount', '2026-01-01,10', '2026-01-02,20'].join('\n');
    deps.fs.files.set('imports/no-desc.csv', csv);
    const p = await csvInspectExec(deps, { csvPath: 'imports/no-desc.csv' });
    expect(p.mappingReadiness).toBe('incomplete');
  });
});

describe('csv_inspect helpers', () => {
  it.each([
    ['a,b,c\n1,2,3', ','],
    ['a;b;c\n1;2;3', ';'],
    ['a\tb\tc\n1\t2\t3', '\t'],
    ['a|b|c\n1|2|3', '|'],
  ])('detectDelimiter(%j) -> %j', (text, expected) => {
    expect(detectDelimiter(text)).toBe(expected);
  });

  it('detectEncoding detects UTF-8 BOM + UTF-16 BOM + default', () => {
    expect(detectEncoding('﻿hello')).toBe('utf-8');
    expect(detectEncoding('plain')).toBe('utf-8');
    const utf16Bom = String.fromCharCode(0xff, 0xfe);
    expect(detectEncoding(`${utf16Bom}x`)).toBe('utf-16');
    expect(detectEncoding('')).toBe('unknown');
  });
});
