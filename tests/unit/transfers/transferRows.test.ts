import { describe, expect, it } from 'vitest';
import { shapeTransferRows } from '@/transfers/transferRows';
import type { Transaction } from '@/transactions/types';
import type { TransferStatus } from '@/transfers/types';

const txn = (over: Partial<Transaction>): Transaction => ({
  id: over.id ?? 't',
  date: over.date ?? '2026-04-10',
  original_amount: over.original_amount ?? -100,
  original_currency: over.original_currency ?? 'EUR',
  description: over.description ?? 'x',
  category: 'Transfer',
  account_id: over.account_id ?? 'A',
  transaction_id: null,
  transfer_id: over.transfer_id ?? 'X',
  deleted_at: over.deleted_at ?? null,
  created_at: '',
  updated_at: '',
});

const accountNames = new Map([
  ['A', 'Checking'],
  ['B', 'Savings'],
]);

describe('shapeTransferRows', () => {
  it('produces one row per transfer with from = negative side, to = positive side', () => {
    const classified = new Map<string, TransferStatus>([
      [
        'X',
        {
          kind: 'paired',
          halves: [
            txn({ id: 'a', original_amount: -200, account_id: 'A' }),
            txn({ id: 'b', original_amount: 200, account_id: 'B' }),
          ],
        },
      ],
    ]);
    const main = new Map<string, number | null>([['a', -200]]);

    const rows = shapeTransferRows(classified, accountNames, main);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      transfer_id: 'X',
      status: 'paired',
      from_account_id: 'A',
      to_account_id: 'B',
      from_account_name: 'Checking',
      to_account_name: 'Savings',
      original_amount: 200,
      original_currency: 'EUR',
      amount_in_main: -200,
    });
  });

  it('orphan rows have to_account_name null', () => {
    const classified = new Map<string, TransferStatus>([
      ['L', { kind: 'orphan', halves: [txn({ id: 'a', original_amount: -50 })] }],
    ]);
    const rows = shapeTransferRows(classified, accountNames, new Map());
    expect(rows[0]?.status).toBe('orphan');
    expect(rows[0]?.to_account_name).toBeNull();
  });

  it('description carries from the negative half', () => {
    const classified = new Map<string, TransferStatus>([
      [
        'X',
        {
          kind: 'paired',
          halves: [
            txn({ id: 'a', original_amount: -200, account_id: 'A', description: 'Rent move' }),
            txn({ id: 'b', original_amount: 200, account_id: 'B', description: 'Rent move' }),
          ],
        },
      ],
    ]);
    const rows = shapeTransferRows(classified, accountNames, new Map());
    expect(rows[0]?.description).toBe('Rent move');
  });

  it('deleted is true only when every half is soft-deleted', () => {
    const both = new Map<string, TransferStatus>([
      [
        'D',
        {
          kind: 'paired',
          halves: [
            txn({ id: 'a', original_amount: -100, deleted_at: '2026-05-01T00:00:00.000Z' }),
            txn({
              id: 'b',
              original_amount: 100,
              account_id: 'B',
              deleted_at: '2026-05-01T00:00:00.000Z',
            }),
          ],
        },
      ],
    ]);
    const partial = new Map<string, TransferStatus>([
      [
        'P',
        {
          kind: 'paired',
          halves: [
            txn({ id: 'a', original_amount: -100, deleted_at: '2026-05-01T00:00:00.000Z' }),
            txn({ id: 'b', original_amount: 100, account_id: 'B' }),
          ],
        },
      ],
    ]);
    expect(shapeTransferRows(both, accountNames, new Map())[0]?.deleted).toBe(true);
    expect(shapeTransferRows(partial, accountNames, new Map())[0]?.deleted).toBe(false);
  });

  it('invalid rows expose reasons', () => {
    const classified = new Map<string, TransferStatus>([
      [
        'I',
        {
          kind: 'invalid',
          halves: [
            txn({ id: 'a', original_amount: -100 }),
            txn({ id: 'b', original_amount: -100, account_id: 'A' }),
          ],
          reasons: ['same-sign', 'same-account'],
        },
      ],
    ]);
    const rows = shapeTransferRows(classified, accountNames, new Map());
    expect(rows[0]?.invalid_reasons).toEqual(['same-sign', 'same-account']);
  });
});
