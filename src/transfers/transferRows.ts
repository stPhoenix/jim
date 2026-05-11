import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';

export interface TransferRow {
  readonly transfer_id: string;
  readonly status: TransferStatus['kind'];
  readonly date: string;
  readonly description: string;
  readonly from_account_id: string | null;
  readonly to_account_id: string | null;
  readonly from_account_name: string | null;
  readonly to_account_name: string | null;
  readonly original_amount: number;
  readonly original_currency: string;
  readonly amount_in_main: number | null;
  readonly deleted: boolean;
  readonly invalid_reasons?: readonly string[];
}

export function shapeTransferRows(
  classified: ReadonlyMap<string, TransferStatus>,
  accountNameById: ReadonlyMap<string, string>,
  amountInMain: ReadonlyMap<string, number | null>,
): TransferRow[] {
  const rows: TransferRow[] = [];
  for (const [transfer_id, status] of classified) {
    const halves = status.halves;
    const negative = halves.find((h) => h.original_amount < 0) ?? halves[0]!;
    const positive = halves.find((h) => h.original_amount > 0) ?? null;
    const amount = Math.abs(negative.original_amount);
    const deleted = halves.every((h) => h.deleted_at !== null);
    rows.push({
      transfer_id,
      status: status.kind,
      date: negative.date,
      description: negative.description,
      from_account_id: negative.account_id,
      to_account_id: positive?.account_id ?? null,
      from_account_name: accountNameById.get(negative.account_id) ?? negative.account_id,
      to_account_name: positive
        ? (accountNameById.get(positive.account_id) ?? positive.account_id)
        : null,
      original_amount: amount,
      original_currency: negative.original_currency,
      amount_in_main: amountInMain.get(negative.id) ?? null,
      deleted,
      ...(status.kind === 'invalid' ? { invalid_reasons: status.reasons } : {}),
    });
  }
  return rows;
}

export function transferHalves(
  classified: ReadonlyMap<string, TransferStatus>,
  transferId: string,
): readonly Transaction[] {
  return classified.get(transferId)?.halves ?? [];
}
