import type { SqlJsStatic, default as InitSqlJs } from 'sql.js';
import type { Logger } from '@/logging/logger';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import type { BinaryFileAdapter, Migration } from '@/db/types';

type SqlJsInitConfig = Parameters<typeof InitSqlJs>[0];

export interface LoadFinanceDbOptions {
  readonly adapter: BinaryFileAdapter;
  readonly path: string;
  readonly logger: Logger;
  readonly migrations?: readonly Migration[];
  readonly debounceMs?: number;
  readonly sqlJsConfig?: SqlJsInitConfig;
}

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

export function resetSqlJsCacheForTests(): void {
  sqlJsPromise = null;
}

async function loadSqlJs(config?: SqlJsInitConfig): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      const mod = await import('sql.js');
      const init = (mod.default ?? (mod as unknown as typeof InitSqlJs)) as typeof InitSqlJs;
      return init(config);
    })();
  }
  return sqlJsPromise;
}

export async function loadFinanceDb(options: LoadFinanceDbOptions): Promise<FinanceDb> {
  const SQL = await loadSqlJs(options.sqlJsConfig);
  const exists = await options.adapter.exists(options.path);
  const db = exists
    ? new SQL.Database(new Uint8Array(await options.adapter.readBinary(options.path)))
    : new SQL.Database();
  applyMigrations(db, options.migrations ?? MIGRATIONS, options.logger);
  return new FinanceDb({
    db,
    adapter: options.adapter,
    path: options.path,
    logger: options.logger,
    debounceMs: options.debounceMs,
  });
}
