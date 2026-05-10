import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { Transaction } from '@/transactions/types';
import type { ConvertToMain, InvalidTransferReason, TransferStatus } from '@/transfers/types';

const AMOUNT_TOLERANCE = 0.01;
const MAX_DATE_GAP_DAYS = 7;

export async function classifyTransfers(
  txns: readonly Transaction[],
  convert: ConvertToMain,
): Promise<Map<string, TransferStatus>> {
  const groups = new Map<string, Transaction[]>();
  for (const t of txns) {
    if (!t.transfer_id || t.deleted_at !== null) continue;
    const list = groups.get(t.transfer_id) ?? [];
    list.push(t);
    groups.set(t.transfer_id, list);
  }

  const result = new Map<string, TransferStatus>();
  for (const [transferId, halves] of groups) {
    if (halves.length === 1) {
      result.set(transferId, { kind: 'orphan', halves });
      continue;
    }
    if (halves.length > 2) {
      result.set(transferId, {
        kind: 'invalid',
        halves,
        reasons: ['pair-cardinality'],
      });
      continue;
    }
    const [a, b] = halves as [Transaction, Transaction];
    const reasons: InvalidTransferReason[] = [];
    if (a.account_id === b.account_id) reasons.push('same-account');
    if (Math.sign(a.original_amount) === Math.sign(b.original_amount)) {
      reasons.push('same-sign');
    }
    const dateGap = Math.abs(differenceInCalendarDays(parseISO(a.date), parseISO(b.date)));
    if (dateGap > MAX_DATE_GAP_DAYS) reasons.push('date-gap');

    const aMain = await convert(a.original_amount, a.original_currency, a.date);
    const bMain = await convert(b.original_amount, b.original_currency, b.date);
    if (aMain !== null && bMain !== null) {
      const denom = Math.max(Math.abs(aMain), Math.abs(bMain));
      if (denom > 0) {
        const diff = Math.abs(Math.abs(aMain) - Math.abs(bMain)) / denom;
        if (diff > AMOUNT_TOLERANCE) reasons.push('amount-mismatch');
      }
    }

    if (reasons.length === 0) {
      result.set(transferId, { kind: 'paired', halves: [a, b] });
    } else {
      result.set(transferId, { kind: 'invalid', halves, reasons });
    }
  }

  return result;
}

export function transferStatusByTxnId(
  classified: ReadonlyMap<string, TransferStatus>,
): Map<string, TransferStatus['kind']> {
  const out = new Map<string, TransferStatus['kind']>();
  for (const status of classified.values()) {
    for (const half of status.halves) {
      out.set(half.id, status.kind);
    }
  }
  return out;
}
