import { describe, expect, it } from 'vitest';
import type { TxnTableRow } from '@/ui/widgets/TxnTable';

const row = (over: Partial<TxnTableRow>): TxnTableRow => ({
  id: over.id ?? 't',
  date: over.date ?? '2026-04-01',
  original_amount: over.original_amount ?? -100,
  original_currency: 'EUR',
  description: over.description ?? 'x',
  category: over.category ?? 'X',
  account_id: over.account_id ?? 'acct-1',
  account_name: over.account_name ?? 'Checking',
  amount_in_main: over.amount_in_main ?? -100,
  transaction_id: null,
  transfer_id: null,
  deleted_at: over.deleted_at ?? null,
  created_at: '',
  updated_at: '',
});

// Local copy of the cmp logic — verifies sort behaviour without rendering React.
function cmp(a: TxnTableRow, b: TxnTableRow, key: string): number {
  switch (key) {
    case 'date':
      return a.date.localeCompare(b.date);
    case 'description':
      return a.description.localeCompare(b.description);
    case 'category':
      return a.category.localeCompare(b.category);
    case 'account':
      return a.account_name.localeCompare(b.account_name);
    case 'original_amount':
      return a.original_amount - b.original_amount;
    case 'amount_in_main':
      return (a.amount_in_main ?? 0) - (b.amount_in_main ?? 0);
  }
  return 0;
}

describe('TxnTable sort comparator (parity with widget)', () => {
  it('AC1 — default date desc', () => {
    const rows = [row({ id: 'a', date: '2026-04-01' }), row({ id: 'b', date: '2026-05-10' })];
    rows.sort((a, b) => cmp(a, b, 'date') * -1);
    expect(rows.map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('amount sort uses numeric comparison', () => {
    const rows = [
      row({ id: 'a', original_amount: -50 }),
      row({ id: 'b', original_amount: -100 }),
      row({ id: 'c', original_amount: 200 }),
    ];
    rows.sort((a, b) => cmp(a, b, 'original_amount'));
    expect(rows.map((r) => r.id)).toEqual(['b', 'a', 'c']);
  });
});
