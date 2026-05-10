import { useEffect, useState } from 'react';
import type { AccountsAdapter } from '@/accounts/accountsAdapter';
import type { OpeningBalancesAdapter } from '@/openingBalances/openingBalancesAdapter';
import type { Account } from '@/accounts/types';
import type { OpeningBalance } from '@/openingBalances/types';

export interface AccountMgmtPanelProps {
  readonly accounts: AccountsAdapter;
  readonly openingBalances: OpeningBalancesAdapter;
  readonly markDirty: () => void;
}

export function AccountMgmtPanel(props: AccountMgmtPanelProps) {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [list, setList] = useState<readonly Account[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setList(props.accounts.list({ includeArchived }));
  }, [props.accounts, includeArchived, tick]);

  const refresh = () => {
    setTick((n) => n + 1);
    props.markDirty();
  };

  return (
    <section className="jim-account-panel">
      <header>
        <h2>Accounts</h2>
        <label>
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
          />
          Include archived
        </label>
      </header>
      {list.length === 0 ? (
        <p className="jim-empty-hint">
          No accounts yet — they appear automatically when you import a CSV.
        </p>
      ) : (
        <ul className="jim-account-list">
          {list.map((acct) => (
            <AccountRow
              key={acct.id}
              account={acct}
              accounts={props.accounts}
              openingBalances={props.openingBalances}
              onChange={refresh}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface AccountRowProps {
  readonly account: Account;
  readonly accounts: AccountsAdapter;
  readonly openingBalances: OpeningBalancesAdapter;
  readonly onChange: () => void;
}

function AccountRow({ account, accounts, openingBalances, onChange }: AccountRowProps) {
  const [name, setName] = useState(account.name);
  const [color, setColor] = useState(account.color ?? '#7f6df2');
  const [primaryCurrency, setPrimaryCurrency] = useState(account.primary_currency);
  const [showLedger, setShowLedger] = useState(false);

  const save = () => {
    if (name !== account.name) accounts.rename(account.id, name);
    if (color !== (account.color ?? '#7f6df2')) accounts.setColor(account.id, color);
    if (primaryCurrency !== account.primary_currency) {
      accounts.setPrimaryCurrency(account.id, primaryCurrency);
    }
    onChange();
  };

  return (
    <li className={`jim-account-row ${account.archived_at !== null ? 'jim-archived' : ''}`}>
      <div className="jim-account-fields">
        <input value={name} onChange={(e) => setName(e.target.value)} />
        <input
          type="color"
          value={normaliseHex(color)}
          onChange={(e) => setColor(e.target.value)}
        />
        <input
          maxLength={3}
          value={primaryCurrency}
          onChange={(e) => setPrimaryCurrency(e.target.value.toUpperCase())}
        />
        <button type="button" onClick={save}>
          Save
        </button>
        {account.archived_at === null ? (
          <button
            type="button"
            onClick={() => {
              accounts.archive(account.id);
              onChange();
            }}
          >
            Archive
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              accounts.unarchive(account.id);
              onChange();
            }}
          >
            Unarchive
          </button>
        )}
        <button type="button" onClick={() => setShowLedger((v) => !v)}>
          {showLedger ? 'Hide ledger' : 'Opening balances'}
        </button>
      </div>
      {showLedger && (
        <OpeningBalanceLedger
          account={account}
          openingBalances={openingBalances}
          onChange={onChange}
        />
      )}
    </li>
  );
}

interface LedgerProps {
  readonly account: Account;
  readonly openingBalances: OpeningBalancesAdapter;
  readonly onChange: () => void;
}

function OpeningBalanceLedger({ account, openingBalances, onChange }: LedgerProps) {
  const [entries, setEntries] = useState<readonly OpeningBalance[]>([]);
  const [draft, setDraft] = useState({
    date: new Date().toISOString().slice(0, 10),
    amount: 0,
    currency: account.primary_currency,
    note: '',
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setEntries(openingBalances.list(account.id));
  }, [account.id, openingBalances, tick]);

  const refresh = () => {
    setTick((n) => n + 1);
    onChange();
  };

  return (
    <div className="jim-ob-ledger">
      <h4>Opening balances</h4>
      <ul>
        {entries.map((e) => (
          <li key={e.id} className="jim-ob-row">
            <span>{e.date}</span>
            <span>
              {e.amount.toFixed(2)} {e.currency}
            </span>
            <span>{e.note ?? ''}</span>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Delete opening balance from ${e.date}?`)) {
                  openingBalances.delete(e.id);
                  refresh();
                }
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      <div className="jim-ob-add">
        <input
          type="date"
          value={draft.date}
          onChange={(ev) => setDraft({ ...draft, date: ev.target.value })}
        />
        <input
          type="number"
          step="0.01"
          value={draft.amount}
          onChange={(ev) => setDraft({ ...draft, amount: Number(ev.target.value) })}
        />
        <input
          maxLength={3}
          value={draft.currency}
          onChange={(ev) => setDraft({ ...draft, currency: ev.target.value.toUpperCase() })}
        />
        <input
          placeholder="note"
          value={draft.note}
          onChange={(ev) => setDraft({ ...draft, note: ev.target.value })}
        />
        <button
          type="button"
          onClick={() => {
            openingBalances.add(account.id, {
              date: draft.date,
              amount: draft.amount,
              currency: draft.currency,
              note: draft.note || null,
            });
            setDraft({ ...draft, amount: 0, note: '' });
            refresh();
          }}
        >
          Add
        </button>
      </div>
    </div>
  );
}

function normaliseHex(value: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return value;
  return '#7f6df2';
}
