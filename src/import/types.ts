import type { CsvRow } from '@/csv/schema';
import type { Transaction } from '@/transactions/types';

export interface ImportSummary {
  readonly importedRows: number;
  readonly newAccounts: number;
  readonly enrichedRows: number;
  readonly orphanTransfers: number;
  readonly fxBackfillPairs: ReadonlyArray<{ date: string; currency: string }>;
}

export interface ImportRowError {
  readonly row: number;
  readonly field: string;
  readonly reason: string;
}

export interface ImportTransferError {
  readonly transfer_id: string;
  readonly reason: string;
}

export type ImportResult =
  | { readonly ok: true; readonly summary: ImportSummary }
  | {
      readonly ok: false;
      readonly stage: 'parse' | 'validate' | 'transfer-gate';
      readonly rowErrors?: readonly ImportRowError[];
      readonly transferErrors?: readonly ImportTransferError[];
    };

export interface DedupResult {
  readonly toInsert: readonly NormalizedRow[];
  readonly toEnrich: readonly { existing: Transaction; from: NormalizedRow }[];
  readonly toRestore: readonly { existing: Transaction; from: NormalizedRow }[];
}

export interface NormalizedRow {
  readonly raw: CsvRow;
  readonly account_id: string;
  readonly precomputed_id: string;
}
