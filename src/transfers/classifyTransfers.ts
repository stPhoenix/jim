import { differenceInCalendarDays, parseISO } from 'date-fns';
import type { Transaction } from '@/transactions/types';
import type { ConvertToMain, InvalidTransferReason, TransferStatus } from '@/transfers/types';

const AMOUNT_TOLERANCE = 0.01;
const MAX_DATE_GAP_DAYS = 7;

export async function classifyTransfers(
  txns: readonly Transaction[],
  convert: ConvertToMain,
): Promise<Map<string, TransferStatus>> {
  const groups = groupByTransferId(txns);
  const result = new Map<string, TransferStatus>();
  for (const [transferId, halves] of groups) {
    result.set(transferId, await classifyGroup(halves, convert));
  }
  return result;
}

function groupByTransferId(txns: readonly Transaction[]): Map<string, Transaction[]> {
  const groups = new Map<string, Transaction[]>();
  for (const t of txns) {
    if (!t.transfer_id || t.deleted_at !== null) continue;
    const list = groups.get(t.transfer_id) ?? [];
    list.push(t);
    groups.set(t.transfer_id, list);
  }
  return groups;
}

async function classifyGroup(
  halves: readonly Transaction[],
  convert: ConvertToMain,
): Promise<TransferStatus> {
  if (halves.length === 1) return { kind: 'orphan', halves };
  if (halves.length > 2) {
    return { kind: 'invalid', halves, reasons: ['pair-cardinality'] };
  }
  const [a, b] = halves as readonly [Transaction, Transaction];
  const reasons = await validatePair(a, b, convert);
  if (reasons.length === 0) return { kind: 'paired', halves: [a, b] };
  return { kind: 'invalid', halves, reasons };
}

async function validatePair(
  a: Transaction,
  b: Transaction,
  convert: ConvertToMain,
): Promise<InvalidTransferReason[]> {
  const reasons: InvalidTransferReason[] = [];
  if (a.account_id === b.account_id) reasons.push('same-account');
  if (Math.sign(a.original_amount) === Math.sign(b.original_amount)) reasons.push('same-sign');
  const dateGap = Math.abs(differenceInCalendarDays(parseISO(a.date), parseISO(b.date)));
  if (dateGap > MAX_DATE_GAP_DAYS) reasons.push('date-gap');
  if (await amountsMismatch(a, b, convert)) reasons.push('amount-mismatch');
  return reasons;
}

async function amountsMismatch(
  a: Transaction,
  b: Transaction,
  convert: ConvertToMain,
): Promise<boolean> {
  const aMain = await convert(a.original_amount, a.original_currency, a.date);
  const bMain = await convert(b.original_amount, b.original_currency, b.date);
  if (aMain === null || bMain === null) return false;
  const denom = Math.max(Math.abs(aMain), Math.abs(bMain));
  if (denom === 0) return false;
  const diff = Math.abs(Math.abs(aMain) - Math.abs(bMain)) / denom;
  return diff > AMOUNT_TOLERANCE;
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
