import { beforeAll, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { applyMigrations, readUserVersion } from '@/db/migrations';
import type { Migration } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

describe('applyMigrations', () => {
  it('returns 0 with no migrations on a fresh DB', () => {
    const db = new SQL.Database();
    const v = applyMigrations(db, []);
    expect(v).toBe(0);
    expect(readUserVersion(db)).toBe(0);
    db.close();
  });

  it('applies pending migrations in order and bumps user_version', () => {
    const db = new SQL.Database();
    const calls: number[] = [];
    const migrations: Migration[] = [
      {
        version: 2,
        up: (d) => {
          calls.push(2);
          d.exec('CREATE TABLE b (id INTEGER)');
        },
      },
      {
        version: 1,
        up: (d) => {
          calls.push(1);
          d.exec('CREATE TABLE a (id INTEGER)');
        },
      },
    ];

    const v = applyMigrations(db, migrations);

    expect(calls).toEqual([1, 2]);
    expect(v).toBe(2);
    expect(readUserVersion(db)).toBe(2);
    db.close();
  });

  it('is idempotent — second run applies nothing', () => {
    const db = new SQL.Database();
    const calls: number[] = [];
    const migrations: Migration[] = [
      {
        version: 1,
        up: (d) => {
          calls.push(1);
          d.exec('CREATE TABLE t (id INTEGER)');
        },
      },
    ];

    applyMigrations(db, migrations);
    const second = applyMigrations(db, migrations);

    expect(second).toBe(1);
    expect(calls).toEqual([1]);
    db.close();
  });

  it('rolls back on error and leaves user_version unchanged', () => {
    const db = new SQL.Database();
    const migrations: Migration[] = [
      { version: 1, up: (d) => d.exec('CREATE TABLE t (id INTEGER)') },
      { version: 2, up: (d) => d.exec('NOT VALID SQL') },
    ];

    expect(() => applyMigrations(db, migrations)).toThrow();
    expect(readUserVersion(db)).toBe(0);
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    expect(tables[0]?.values ?? []).toEqual([]);
    db.close();
  });

  it('throws on duplicate migration versions', () => {
    const db = new SQL.Database();
    expect(() =>
      applyMigrations(db, [
        { version: 1, up: () => undefined },
        { version: 1, up: () => undefined },
      ]),
    ).toThrow(/duplicate migration version 1/);
    db.close();
  });
});
