import { describe, expect, it } from 'vitest';
import { classifyBulkSelection } from '@/transactions/bulkEditPreflight';
import type { Transaction } from '@/transactions/types';
import type { TransferStatusKind } from '@/transactions/bulkEditPreflight';

const baseTxn = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 't1',
  date: '2026-05-01',
  original_amount: -10,
  original_currency: 'EUR',
  description: 'x',
  category: 'A',
  account_id: 'acct-1',
  transaction_id: null,
  transfer_id: null,
  deleted_at: null,
  created_at: '2026-05-01T00:00:00.000Z',
  updated_at: '2026-05-01T00:00:00.000Z',
  ...overrides,
});

function setup(): {
  ids: string[];
  txnsById: Map<string, Transaction>;
  statusById: Map<string, TransferStatusKind>;
} {
  const clean1 = baseTxn({ id: 'clean1' });
  const clean2 = baseTxn({ id: 'clean2', transfer_id: 'tr-orphan' });
  const paired1 = baseTxn({ id: 'paired1', transfer_id: 'tr-1' });
  const paired2 = baseTxn({ id: 'paired2', transfer_id: 'tr-2', original_amount: 100 });
  const txnsById = new Map<string, Transaction>([
    [clean1.id, clean1],
    [clean2.id, clean2],
    [paired1.id, paired1],
    [paired2.id, paired2],
  ]);
  const statusById = new Map<string, TransferStatusKind>([
    ['clean2', 'orphan'],
    ['paired1', 'paired'],
    ['paired2', 'paired'],
  ]);
  return {
    ids: ['clean1', 'clean2', 'paired1', 'paired2'],
    txnsById,
    statusById,
  };
}

describe('classifyBulkSelection', () => {
  it('account: puts paired halves into pairedConflicts with reason "account"', () => {
    const { ids, txnsById, statusById } = setup();
    const out = classifyBulkSelection(ids, txnsById, statusById, { account: true });
    expect(out.clean).toEqual(['clean1', 'clean2']);
    expect(out.pairedConflicts).toEqual([
      { id: 'paired1', transfer_id: 'tr-1', reasons: ['account'] },
      { id: 'paired2', transfer_id: 'tr-2', reasons: ['account'] },
    ]);
    expect(out.categoryPaired).toEqual([]);
  });

  it('type: puts paired halves into pairedConflicts with reason "type"', () => {
    const { ids, txnsById, statusById } = setup();
    const out = classifyBulkSelection(ids, txnsById, statusById, { type: true });
    expect(out.clean).toEqual(['clean1', 'clean2']);
    expect(out.pairedConflicts).toEqual([
      { id: 'paired1', transfer_id: 'tr-1', reasons: ['type'] },
      { id: 'paired2', transfer_id: 'tr-2', reasons: ['type'] },
    ]);
  });

  it('account + type: combined reasons on each paired half', () => {
    const { ids, txnsById, statusById } = setup();
    const out = classifyBulkSelection(ids, txnsById, statusById, { account: true, type: true });
    expect(out.pairedConflicts).toEqual([
      { id: 'paired1', transfer_id: 'tr-1', reasons: ['account', 'type'] },
      { id: 'paired2', transfer_id: 'tr-2', reasons: ['account', 'type'] },
    ]);
  });

  it('category only: paired halves into categoryPaired, NOT pairedConflicts', () => {
    const { ids, txnsById, statusById } = setup();
    const out = classifyBulkSelection(ids, txnsById, statusById, { category: true });
    expect(out.pairedConflicts).toEqual([]);
    expect(out.categoryPaired).toEqual([
      { id: 'paired1', transfer_id: 'tr-1' },
      { id: 'paired2', transfer_id: 'tr-2' },
    ]);
    expect(out.clean).toEqual(['clean1', 'clean2', 'paired1', 'paired2']);
  });

  it('category + account: paired into both categoryPaired and pairedConflicts (account reason)', () => {
    const { ids, txnsById, statusById } = setup();
    const out = classifyBulkSelection(ids, txnsById, statusById, {
      category: true,
      account: true,
    });
    expect(out.pairedConflicts).toEqual([
      { id: 'paired1', transfer_id: 'tr-1', reasons: ['account'] },
      { id: 'paired2', transfer_id: 'tr-2', reasons: ['account'] },
    ]);
    expect(out.categoryPaired).toEqual([
      { id: 'paired1', transfer_id: 'tr-1' },
      { id: 'paired2', transfer_id: 'tr-2' },
    ]);
  });

  it('orphan transfers are treated as clean (not paired conflict)', () => {
    const { ids, txnsById, statusById } = setup();
    const out = classifyBulkSelection(ids, txnsById, statusById, { account: true, type: true });
    expect(out.clean).toContain('clean2');
    expect(out.pairedConflicts.find((c) => c.id === 'clean2')).toBeUndefined();
  });

  it('returns empty everything for empty ids', () => {
    const { txnsById, statusById } = setup();
    const out = classifyBulkSelection([], txnsById, statusById, { category: true, account: true });
    expect(out).toEqual({ clean: [], pairedConflicts: [], categoryPaired: [] });
  });

  it('unknown id is silently skipped', () => {
    const { txnsById, statusById } = setup();
    const out = classifyBulkSelection(['ghost'], txnsById, statusById, { account: true });
    expect(out).toEqual({ clean: [], pairedConflicts: [], categoryPaired: [] });
  });
});
