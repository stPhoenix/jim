import type { Logger } from '@/logging/logger';
import { debounce, type DebouncedFn } from '@/util/debounce';
import type { BinaryFileAdapter, SqlJsDatabase, SqlParams, SqlValue } from '@/db/types';

export interface FinanceDbOptions {
  readonly db: SqlJsDatabase;
  readonly adapter: BinaryFileAdapter;
  readonly path: string;
  readonly logger: Logger;
  readonly debounceMs?: number;
}

export class FinanceDb {
  private readonly db: SqlJsDatabase;
  private readonly adapter: BinaryFileAdapter;
  private readonly path: string;
  private readonly logger: Logger;
  private readonly scheduleFlush: DebouncedFn<[]>;
  private dirty = false;
  private flushChain: Promise<void> = Promise.resolve();
  private closed = false;
  private transactionDepth = 0;

  constructor(options: FinanceDbOptions) {
    this.db = options.db;
    this.adapter = options.adapter;
    this.path = options.path;
    this.logger = options.logger;
    this.scheduleFlush = debounce(() => {
      void this.flush();
    }, options.debounceMs ?? 2000);
  }

  isDirty(): boolean {
    return this.dirty;
  }

  run(sql: string, params?: SqlParams): void {
    const stmt = this.db.prepare(sql);
    try {
      stmt.run(this.bindable(params));
    } finally {
      stmt.free();
    }
    this.markDirty();
  }

  exec(sql: string): void {
    this.db.exec(sql);
    this.markDirty();
  }

  all<T>(sql: string, params?: SqlParams): T[] {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(this.bindable(params));
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  get<T>(sql: string, params?: SqlParams): T | null {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(this.bindable(params));
      if (!stmt.step()) return null;
      return stmt.getAsObject() as T;
    } finally {
      stmt.free();
    }
  }

  transaction<T>(fn: () => T): T {
    if (this.transactionDepth > 0) {
      this.transactionDepth++;
      try {
        return fn();
      } finally {
        this.transactionDepth--;
      }
    }
    this.db.exec('BEGIN');
    this.transactionDepth = 1;
    try {
      const result = fn();
      this.db.exec('COMMIT');
      this.markDirty();
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    } finally {
      this.transactionDepth = 0;
    }
  }

  async transactionAsync<T>(fn: () => Promise<T>): Promise<T> {
    if (this.transactionDepth > 0) {
      this.transactionDepth++;
      try {
        return await fn();
      } finally {
        this.transactionDepth--;
      }
    }
    this.db.exec('BEGIN');
    this.transactionDepth = 1;
    try {
      const result = await fn();
      this.db.exec('COMMIT');
      this.markDirty();
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    } finally {
      this.transactionDepth = 0;
    }
  }

  async flush(): Promise<void> {
    this.scheduleFlush.cancel();
    if (!this.dirty) return;
    const next = this.flushChain.then(() => this.doFlush());
    this.flushChain = next.catch(() => undefined);
    return next;
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    await this.flush();
    this.db.close();
  }

  private bindable(params?: SqlParams): SqlValue[] {
    return params ? (params as SqlValue[]) : [];
  }

  private markDirty(): void {
    this.dirty = true;
    this.scheduleFlush();
  }

  private async doFlush(): Promise<void> {
    const start = Date.now();
    const blob = this.db.export();
    const lastSlash = this.path.lastIndexOf('/');
    if (lastSlash > 0) {
      const dir = this.path.slice(0, lastSlash);
      if (!(await this.adapter.exists(dir))) {
        await this.adapter.mkdir(dir);
      }
    }
    const out = new ArrayBuffer(blob.byteLength);
    new Uint8Array(out).set(blob);
    await this.adapter.writeBinary(this.path, out);
    this.dirty = false;
    this.logger.info('db.flush', { bytes: blob.byteLength, durationMs: Date.now() - start });
  }
}
