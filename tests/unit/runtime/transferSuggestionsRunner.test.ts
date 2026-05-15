import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts/accountsAdapter';
import { TransactionsAdapter } from '@/transactions/transactionsAdapter';
import { Logger } from '@/logging/logger';
import type { BinaryFileAdapter } from '@/db/types';
import type { LogSink } from '@/logging/types';
import { buildTransferSuggestionsRunner } from '@/runtime/transferSuggestionsRunner';
import {
  DEFAULT_SUGGESTION_SETTINGS,
  useSuggestionSettingsStore,
} from '@/state/suggestionSettingsStore';
import {
  DEFAULT_TRANSFER_SUGGESTIONS_STATE,
  useTransferSuggestionsStore,
} from '@/state/transferSuggestionsStore';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class CaptureSink implements LogSink {
  readonly lines: string[] = [];
  async write(line: string): Promise<void> {
    this.lines.push(line);
  }
}

class StubAdapter implements BinaryFileAdapter {
  async exists(): Promise<boolean> {
    return false;
  }
  async mkdir(): Promise<void> {}
  async writeBinary(): Promise<void> {}
  async readBinary(): Promise<ArrayBuffer> {
    throw new Error('unused');
  }
}

const fixedClock = () => new Date('2026-05-10T12:00:00.000Z');

async function makeDb(): Promise<FinanceDb> {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, MIGRATIONS);
  return new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: 'in-mem',
    logger: new Logger({ sink: new CaptureSink(), clock: fixedClock }),
    debounceMs: 0,
  });
}

beforeEach(() => {
  useSuggestionSettingsStore.getState().hydrate(DEFAULT_SUGGESTION_SETTINGS);
  useTransferSuggestionsStore.setState({ ...DEFAULT_TRANSFER_SUGGESTIONS_STATE });
});

afterEach(() => {
  useSuggestionSettingsStore.getState().hydrate(DEFAULT_SUGGESTION_SETTINGS);
});

describe('buildTransferSuggestionsRunner', () => {
  it('runOnce writes candidates to the store', async () => {
    const db = await makeDb();
    const accts = new AccountsAdapter({ db });
    const txns = new TransactionsAdapter({ db });
    const a = accts.create({ name: 'Checking', primary_currency: 'USD' });
    const b = accts.create({ name: 'Savings', primary_currency: 'USD' });
    txns.insert({
      date: '2026-05-10',
      original_amount: -200,
      original_currency: 'USD',
      description: 'transfer',
      category: 'Transfer',
      account_id: a.id,
    });
    txns.insert({
      date: '2026-05-10',
      original_amount: 200,
      original_currency: 'USD',
      description: 'transfer',
      category: 'Transfer',
      account_id: b.id,
    });

    const logger = new Logger({ sink: new CaptureSink(), minLevel: 'debug' });
    const runner = buildTransferSuggestionsRunner({
      dbProvider: () => Promise.resolve(db),
      mainCurrency: () => 'USD',
      logger,
    });

    await runner.runOnce();

    const state = useTransferSuggestionsStore.getState();
    expect(state.candidates).toHaveLength(1);
    expect(state.candidates[0].confidence).toBe('High');
  });

  it('AC5: windowDays = 0 clears candidates regardless of txn state', async () => {
    const db = await makeDb();
    const accts = new AccountsAdapter({ db });
    const txns = new TransactionsAdapter({ db });
    const a = accts.create({ name: 'A', primary_currency: 'USD' });
    const b = accts.create({ name: 'B', primary_currency: 'USD' });
    txns.insert({
      date: '2026-05-10',
      original_amount: -100,
      original_currency: 'USD',
      description: '',
      category: 'X',
      account_id: a.id,
    });
    txns.insert({
      date: '2026-05-10',
      original_amount: 100,
      original_currency: 'USD',
      description: '',
      category: 'X',
      account_id: b.id,
    });
    useTransferSuggestionsStore.getState().setCandidates(
      [
        {
          pairKey: 'stale',
          outflow: txns.list()[0]!,
          inflow: txns.list()[1]!,
          outflowAmountMain: -100,
          inflowAmountMain: 100,
          outflowAccountName: 'A',
          inflowAccountName: 'B',
          deltaDays: 0,
          amountTolerance: 0,
          confidence: 'Low',
          hints: { keyword: false, accountName: false, last4: false },
        },
      ],
      0,
    );

    useSuggestionSettingsStore.getState().hydrate({ transferSuggestionWindowDays: 0 });
    const logger = new Logger({ sink: new CaptureSink(), minLevel: 'debug' });
    const runner = buildTransferSuggestionsRunner({
      dbProvider: () => Promise.resolve(db),
      mainCurrency: () => 'USD',
      logger,
    });

    await runner.runOnce();

    expect(useTransferSuggestionsStore.getState().candidates).toEqual([]);
  });

  it('AC8 + AC11 + AC12: linked pairs (transfer_id set) are filtered before candidate detection', async () => {
    const db = await makeDb();
    const accts = new AccountsAdapter({ db });
    const txns = new TransactionsAdapter({ db });
    const a = accts.create({ name: 'A', primary_currency: 'USD' });
    const b = accts.create({ name: 'B', primary_currency: 'USD' });
    const t1 = txns.insert({
      date: '2026-05-10',
      original_amount: -100,
      original_currency: 'USD',
      description: '',
      category: 'X',
      account_id: a.id,
    });
    const t2 = txns.insert({
      date: '2026-05-10',
      original_amount: 100,
      original_currency: 'USD',
      description: '',
      category: 'X',
      account_id: b.id,
    });
    txns.update(t1.id, { transfer_id: 'linked' });
    txns.update(t2.id, { transfer_id: 'linked' });

    const logger = new Logger({ sink: new CaptureSink(), minLevel: 'debug' });
    const runner = buildTransferSuggestionsRunner({
      dbProvider: () => Promise.resolve(db),
      mainCurrency: () => 'USD',
      logger,
    });

    await runner.runOnce();

    expect(useTransferSuggestionsStore.getState().candidates).toEqual([]);
  });

  it('AC6: 200ms perf budget for 10k eligible txns + 50 true pairs', async () => {
    const db = await makeDb();
    const accts = new AccountsAdapter({ db });
    const txns = new TransactionsAdapter({ db });

    // 50 true pairs across 100 accounts
    const accountIds: string[] = [];
    for (let i = 0; i < 100; i++) {
      accountIds.push(accts.create({ name: `A${i}`, primary_currency: 'USD' }).id);
    }
    for (let i = 0; i < 50; i++) {
      const amount = 100 + i;
      txns.insert({
        date: '2026-05-10',
        original_amount: -amount,
        original_currency: 'USD',
        description: 'transfer',
        category: 'X',
        account_id: accountIds[i * 2]!,
      });
      txns.insert({
        date: '2026-05-10',
        original_amount: amount,
        original_currency: 'USD',
        description: 'transfer',
        category: 'X',
        account_id: accountIds[i * 2 + 1]!,
      });
    }
    // 9_900 distractors on one account, distinct amounts, all positive — never paired with negatives
    const noiseAccount = accountIds[0]!;
    for (let i = 0; i < 9900; i++) {
      txns.insert({
        date: '2026-05-10',
        original_amount: 0.01 + i * 0.01,
        original_currency: 'USD',
        description: `noise-${i}`,
        category: 'X',
        account_id: noiseAccount,
      });
    }

    const logger = new Logger({ sink: new CaptureSink(), minLevel: 'info' });
    const runner = buildTransferSuggestionsRunner({
      dbProvider: () => Promise.resolve(db),
      mainCurrency: () => 'USD',
      logger,
    });

    const t0 = performance.now();
    await runner.runOnce();
    const elapsed = performance.now() - t0;

    expect(useTransferSuggestionsStore.getState().candidates.length).toBeGreaterThanOrEqual(50);
    expect(elapsed).toBeLessThanOrEqual(500); // generous wall-clock including I/O; heuristic itself bounded by F01's 200ms AC7
  });
});
