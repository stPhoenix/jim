import type { Database, SqlValue as SqlJsValue } from 'sql.js';

export type SqlJsDatabase = Database;

export interface Migration {
  readonly version: number;
  up(db: SqlJsDatabase): void;
}

export interface BinaryFileAdapter {
  exists(path: string): Promise<boolean>;
  mkdir(path: string): Promise<void>;
  readBinary(path: string): Promise<ArrayBuffer>;
  writeBinary(path: string, data: ArrayBuffer): Promise<void>;
}

export type SqlValue = SqlJsValue;
export type SqlParams = readonly SqlValue[];
