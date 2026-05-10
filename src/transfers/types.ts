import type { Transaction } from '@/transactions/types';

export type InvalidTransferReason =
  | 'same-account'
  | 'same-sign'
  | 'amount-mismatch'
  | 'date-gap'
  | 'pair-cardinality';

export type TransferStatus =
  | { readonly kind: 'paired'; readonly halves: readonly [Transaction, Transaction] }
  | { readonly kind: 'orphan'; readonly halves: readonly Transaction[] }
  | {
      readonly kind: 'invalid';
      readonly halves: readonly Transaction[];
      readonly reasons: readonly InvalidTransferReason[];
    };

export type ConvertToMain = (
  amount: number,
  currency: string,
  date: string,
) => Promise<number | null>;
