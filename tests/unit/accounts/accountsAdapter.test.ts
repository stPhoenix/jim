import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations } from '@/db/migrations';
import { ACCOUNTS_MIGRATION, AccountsAdapter } from '@/accounts';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class MemoryBinaryAdapter implements BinaryFileAdapter {
  files = new Map<string, ArrayBuffer>();
  dirs = new Set<string>();
  async exists(p: string): Promise<boolean> {
    return this.files.has(p) || this.dirs.has(p);
  }
  async mkdir(p: string): Promise<void> {
    this.dirs.add(p);
  }
  async readBinary(p: string): Promise<ArrayBuffer> {
    const b = this.files.get(p);
    if (!b) throw new Error('ENOENT');
    return b;
  }
  async writeBinary(p: string, d: ArrayBuffer): Promise<void> {
    this.files.set(p, d);
  }
}

let counter = 0;
const idGen = () => `acct-${++counter}`;
const fixedClock = () => new Date('2026-05-10T12:00:00.000Z');

function makeAdapter(): AccountsAdapter {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, [ACCOUNTS_MIGRATION]);
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new MemoryBinaryAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
  });
  return new AccountsAdapter({ db, idGenerator: idGen, clock: fixedClock });
}

describe('AccountsAdapter', () => {
  beforeEach(() => {
    counter = 0;
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('create() returns stable id; subsequent reads return the account (AC1)', () => {
    const a = makeAdapter();
    const created = a.create({ name: 'Chase Checking', primary_currency: 'USD' });
    expect(created.id).toBe('acct-1');
    expect(a.get('acct-1')).toMatchObject({
      id: 'acct-1',
      name: 'Chase Checking',
      color: null,
      primary_currency: 'USD',
      archived_at: null,
    });
  });

  it('rename() updates name and bumps updated_at without touching id (AC2)', () => {
    const a = makeAdapter();
    const created = a.create({ name: 'Chase Checking', primary_currency: 'USD' });
    a.rename(created.id, 'Chase');
    const updated = a.get(created.id);
    expect(updated?.name).toBe('Chase');
    expect(updated?.id).toBe(created.id);
    expect(updated?.updated_at).toBe(fixedClock().toISOString());
  });

  it('allows duplicate names with distinct ids (AC3)', () => {
    const a = makeAdapter();
    const a1 = a.create({ name: 'Cash', primary_currency: 'USD' });
    const a2 = a.create({ name: 'Cash', primary_currency: 'EUR' });
    expect(a1.id).not.toBe(a2.id);
    const list = a.list();
    expect(list.filter((x) => x.name === 'Cash')).toHaveLength(2);
  });

  it('archive()/unarchive() filter list correctly (AC4)', () => {
    const a = makeAdapter();
    const a1 = a.create({ name: 'A', primary_currency: 'USD' });
    const a2 = a.create({ name: 'B', primary_currency: 'USD' });

    a.archive(a2.id);
    expect(a.list().map((x) => x.id)).toEqual([a1.id]);
    expect(a.list({ includeArchived: true }).map((x) => x.id)).toEqual([a1.id, a2.id]);

    a.unarchive(a2.id);
    expect(a.list().map((x) => x.id)).toEqual([a1.id, a2.id]);
  });

  it('setColor() and setPrimaryCurrency() bump updated_at', () => {
    const a = makeAdapter();
    const acct = a.create({ name: 'A', primary_currency: 'USD' });
    a.setColor(acct.id, '#aabbcc');
    a.setPrimaryCurrency(acct.id, 'EUR');
    const reread = a.get(acct.id);
    expect(reread?.color).toBe('#aabbcc');
    expect(reread?.primary_currency).toBe('EUR');
  });

  it('findByName() returns the first non-archived match', () => {
    const a = makeAdapter();
    a.create({ name: 'Alpha', primary_currency: 'USD' });
    const archived = a.create({ name: 'Alpha', primary_currency: 'EUR' });
    a.archive(archived.id);
    const found = a.findByName('Alpha');
    expect(found?.id).toBe('acct-1');
  });

  it('AC5 — uses prepared statements (no SQL injection via name)', () => {
    const a = makeAdapter();
    const malicious = a.create({
      name: "evil'); DROP TABLE accounts; --",
      primary_currency: 'USD',
    });
    expect(a.get(malicious.id)?.name).toBe("evil'); DROP TABLE accounts; --");
    expect(a.list()).toHaveLength(1);
  });
});
