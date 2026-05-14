import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { FinanceDb } from '@/db/financeDb';
import { applyMigrations, MIGRATIONS } from '@/db/migrations';
import { AccountsAdapter } from '@/accounts';
import { TransactionsAdapter } from '@/transactions';
import { runImport } from '@/import';
import { Logger } from '@/logging/logger';
import type { LogSink } from '@/logging/types';
import type { BinaryFileAdapter } from '@/db/types';

let SQL: SqlJsStatic;

beforeAll(async () => {
  SQL = await initSqlJs();
});

class MemorySink implements LogSink {
  readonly lines: string[] = [];
  async write(): Promise<void> {}
}

class StubAdapter implements BinaryFileAdapter {
  async exists(): Promise<boolean> {
    return false;
  }
  async mkdir(): Promise<void> {}
  async readBinary(): Promise<ArrayBuffer> {
    throw new Error('unused');
  }
  async writeBinary(): Promise<void> {}
}

const fixedClock = () => new Date('2026-05-10T12:00:00.000Z');

function makeStack(): { db: FinanceDb; accounts: AccountsAdapter; txns: TransactionsAdapter } {
  const sqlDb = new SQL.Database();
  applyMigrations(sqlDb, MIGRATIONS);
  const db = new FinanceDb({
    db: sqlDb,
    adapter: new StubAdapter(),
    path: '.jim/finance/db.sqlite',
    logger: new Logger({ sink: new MemorySink(), clock: fixedClock }),
  });
  let n = 0;
  const accounts = new AccountsAdapter({ db, idGenerator: () => `acct-${++n}`, clock: fixedClock });
  const txns = new TransactionsAdapter({ db, clock: fixedClock });
  return { db, accounts, txns };
}

const minimalCsv = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-100.00,EUR,Housing,Rent,Checking,,
2026-04-02,2500.00,EUR,Salary,Pay,Checking,,
`;

const identityConvert = async (a: number) => a;
const logger = new Logger({ sink: new MemorySink(), clock: fixedClock });

describe('runImport', () => {
  let stack: ReturnType<typeof makeStack>;

  beforeEach(() => {
    stack = makeStack();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-05-10T00:00:00.000Z'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('AC1 — imports valid rows; reports counts', async () => {
    const result = await runImport({
      text: minimalCsv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.summary.importedRows).toBe(2);
      expect(result.summary.newAccounts).toBe(1);
      expect(result.summary.fxBackfillPairs).toEqual([
        { date: '2026-04-01', currency: 'EUR' },
        { date: '2026-04-02', currency: 'EUR' },
      ]);
    }
    expect(stack.txns.list().length).toBe(2);
  });

  it('AC2 — rejects whole file if any row invalid', async () => {
    const bad = minimalCsv + '2026-04-03,0,EUR,X,Y,Checking,,\n';
    const result = await runImport({
      text: bad,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.stage).toBe('validate');
      expect(result.rowErrors?.[0]?.reason).toBe('non-zero');
    }
    expect(stack.txns.list().length).toBe(0);
  });

  it('AC3 + AC5 — re-import is idempotent (fallback hash dedup)', async () => {
    await runImport({
      text: minimalCsv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    const second = await runImport({
      text: minimalCsv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.summary.importedRows).toBe(0);
    expect(stack.txns.list().length).toBe(2);
  });

  it('re-import after soft-delete inserts fresh rows (dedup ignores soft-deleted)', async () => {
    await runImport({
      text: minimalCsv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    for (const t of stack.txns.list()) stack.txns.softDelete(t.id);
    expect(stack.txns.list().length).toBe(0);
    expect(stack.txns.list({ includeDeleted: true }).length).toBe(2);

    const second = await runImport({
      text: minimalCsv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.summary.importedRows).toBe(2);
    expect(stack.txns.list().length).toBe(2);
  });

  it('AC4 — strong-key dedup wins when transaction_id matches even if description changed', async () => {
    const csv1 = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-12.99,USD,Subs,Old description,CC,sub-1,
`;
    const csv2 = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-12.99,USD,Subs,New description text,CC,sub-1,
`;
    await runImport({
      text: csv1,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    const second = await runImport({
      text: csv2,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(second.ok).toBe(true);
    if (second.ok) expect(second.summary.importedRows).toBe(0);
    expect(stack.txns.list().length).toBe(1);
  });

  it('AC6 — collision enriches existing transfer_id when incoming has one', async () => {
    const first = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-100.00,EUR,Transfer,Move,Checking,,
`;
    const second = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-100.00,EUR,Transfer,Move,Checking,,xfer-9
`;
    await runImport({
      text: first,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    const result = await runImport({
      text: second,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.summary.enrichedRows).toBe(1);
    const reread = stack.txns.list()[0];
    expect(reread?.transfer_id).toBe('xfer-9');
  });

  it('AC7 — multiple new account names create multiple accounts', async () => {
    const csv = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-10.00,EUR,X,a,Checking,,
2026-04-01,-10.00,EUR,X,b,Savings,,
`;
    const result = await runImport({
      text: csv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.summary.newAccounts).toBe(2);
  });

  it('AC10 — same-account transfer pair rejects whole import', async () => {
    const csv = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-200.00,EUR,Transfer,out,Checking,,xfer-A
2026-04-01,200.00,EUR,Transfer,in,Checking,,xfer-A
`;
    const result = await runImport({
      text: csv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.stage).toBe('transfer-gate');
      expect(result.transferErrors?.[0]?.reason).toBe('same-account');
    }
    expect(stack.txns.list().length).toBe(0);
  });

  it('AC11 — amount-mismatch >1% rejects whole import', async () => {
    const csv = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-100.00,EUR,Transfer,out,Checking,,xfer-B
2026-04-01,103.00,EUR,Transfer,in,Savings,,xfer-B
`;
    const result = await runImport({
      text: csv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.transferErrors?.some((e) => e.reason === 'amount-mismatch')).toBe(true);
    }
    expect(stack.txns.list().length).toBe(0);
  });

  it('AC12 — single-half transfer imports with orphan flag (non-blocking)', async () => {
    const csv = `date,amount,currency,category,description,account,transaction_id,transfer_id
2026-04-01,-150.00,EUR,Transfer,out,Checking,,xfer-LONELY
`;
    const result = await runImport({
      text: csv,
      accounts: stack.accounts,
      transactions: stack.txns,
      db: stack.db,
      logger,
      convert: identityConvert,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.summary.importedRows).toBe(1);
      expect(result.summary.orphanTransfers).toBe(1);
    }
  });
});
