# SRS — Personal Finance Plugin for Obsidian

**Status**: Draft v0.1
**Date**: 2026-05-10
**Owner**: bohdansapovsky@gmail.com

---

## 1. Purpose

A desktop-only Obsidian plugin for personal finance tracking. Users import a standardised CSV of transactions, view a dashboard with category breakdowns, cashflow over time, and account balances, and edit transactions in place. Multi-currency and multi-account from day one. All data stays local.

## 2. Scope

### In Scope (v1)

- CSV import with fixed schema (schema TBD — see §13).
- Multi-account ledger; accounts auto-discovered from CSV and user-managed.
- Multi-currency: original amount/currency stored verbatim; conversion to user-set main currency at view time using cached historical FX rates.
- Dashboard: pies (expense by category, income by category, expense vs income), table (sortable by name/date/category), date-range filter, click-to-filter pie segments.
- Total balance widget (toggle: aggregated vs per-account).
- Cashflow widget: bar chart (income/expense per month) + overlaid line (net).
- Transaction edit/delete via form. Soft delete with N-day retention.
- Per-account opening-balance ledger.
- Settings: main currency, soft-delete retention days, FX provider config, sample CSV download.

### Out of Scope (v1)

- Mobile platforms.
- Bulk edit / bulk recategorize.
- Budget targets, alerts, forecasting.
- Cloud sync (relies on user's vault sync).
- Investments, splits.
- AI/LLM features (no agent integration).
- CSV export.

## 3. Definitions

| Term                   | Meaning                                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------ |
| Txn                    | A single transaction row.                                                                        |
| Main currency          | Display currency selected in settings. All charts/totals shown in this.                          |
| Original currency      | Currency the txn was actually executed in (per CSV row).                                         |
| Account                | Source pool of funds (e.g. "Checking", "Visa"). String identifier from CSV.                      |
| Opening balance ledger | Per-account list of `(date, amount)` entries representing balance at points before CSV coverage. |
| Soft delete            | Txn flagged `deleted_at`, hidden from default views, purged after retention window.              |
| FX rate                | Exchange rate `(date, base, quote) → rate`. ECB reference rate via Frankfurter.                  |

## 4. Users

- **Primary**: single user managing personal finances inside their Obsidian vault. Technical enough to export CSV from a bank or convert one to the plugin's schema.

## 5. Functional Requirements

### 5.1 Import

- **FR-IMPORT-01** Plugin SHALL provide a "Download sample CSV" action in settings.
- **FR-IMPORT-02** Plugin SHALL accept CSV files via a file picker in the dashboard view.
- **FR-IMPORT-03** Plugin SHALL parse CSV with `papaparse` and validate every row against a Zod schema.
- **FR-IMPORT-04** Plugin SHALL reject the entire import if any row fails validation, surfacing per-row errors (row number, field, reason) in a Notice + log.
- **FR-IMPORT-05** Plugin SHALL deduplicate rows on import using the following precedence:
  1. **Strong key**: if both incoming row and an existing row have a non-empty `transaction_id` and they match (case-sensitive, trimmed), treat as duplicate regardless of other field values.
  2. **Fallback hash**: otherwise compute `hash(date, original_amount, original_currency, description, account)`. If an existing row has the same hash, treat as duplicate.
     Re-importing the same CSV SHALL NOT duplicate txns under either key.
- **FR-IMPORT-06** On import, the plugin SHALL collect distinct `(date, original_currency)` pairs, query FX cache, and batch-fetch any missing rates from the configured FX provider.
- **FR-IMPORT-07** Import SHALL succeed even if FX backfill fails; affected txns SHALL be flagged "rate pending" in the UI with a manual retry action.
- **FR-IMPORT-08** Plugin SHALL auto-discover new accounts from the CSV `account` column and create matching account records (default name = column value).
- **FR-IMPORT-09** On dedup collision (FR-IMPORT-05), the plugin SHALL enrich the existing row when an optional field is empty on the existing row but non-empty on the incoming row. Enrichable fields: `transaction_id`, `transfer_id`. All other field mismatches SHALL be ignored (existing row wins).

### 5.2 Transactions

- **FR-TXN-01** Plugin SHALL store every txn with: `id, transaction_id, date, original_amount, original_currency, category, description, account, transfer_id, created_at, updated_at, deleted_at`. `id` is the plugin's internal stable id (the dedup hash from FR-IMPORT-05); `transaction_id` is the optional bank-provided external identifier.
- **FR-TXN-02** Original amount and currency SHALL never be mutated by FX conversion.
- **FR-TXN-03** Sign convention: negative `original_amount` = expense, positive = income. (Confirm in CSV schema discussion.)
- **FR-TXN-04** Plugin SHALL provide a form to create, edit, and (soft) delete a single txn. Fields editable: date, original_amount, original_currency, category, description, account, transfer_id, transaction_id. `transaction_id` is editable but warned as "external bank id — change with care".
- **FR-TXN-05** Edits SHALL bump `updated_at`. Soft delete SHALL set `deleted_at = now()`.
- **FR-TXN-06** A daily background sweep SHALL hard-delete soft-deleted txns where `now() - deleted_at > retention_days` (setting).
- **FR-TXN-07** A "Show deleted" toggle in the table SHALL surface soft-deleted rows within the retention window, with a "Restore" action that clears `deleted_at`.
- **FR-TXN-08** Bulk edit is out of scope for v1.

### 5.3 Accounts

- **FR-ACCT-01** Plugin SHALL maintain an accounts table: `id, name, color, opening_balance_entries[], archived_at, created_at, updated_at`.
- **FR-ACCT-02** User SHALL be able to rename an account. Rename SHALL NOT alter linked txn rows; linkage is by stable account id.
- **FR-ACCT-03** User SHALL be able to set a color per account (used in widgets).
- **FR-ACCT-04** User SHALL be able to archive an account. Archived accounts SHALL be hidden from default account selectors and dashboard aggregations, but their txns SHALL remain in the table when explicitly selected.
- **FR-ACCT-05** Each account SHALL support a full opening-balance ledger: ordered list of `(date, amount, currency, note)` entries representing balance baselines prior to or between CSV-covered periods.
- **FR-ACCT-06** Account balance at any point in time SHALL be computed as: sum of opening-balance entries with `entry.date <= t` + sum of non-deleted txns on that account with `txn.date <= t`, all converted to main currency.

### 5.4 FX

- **FR-FX-01** Default FX provider SHALL be Frankfurter (`https://api.frankfurter.dev/v1`), no API key.
- **FR-FX-02** FX rates SHALL be cached in sqlite table `fx_rates(date, base, quote, rate, fetched_at, PRIMARY KEY(date, base, quote))`.
- **FR-FX-03** Lookup order for `convert(amount, from, to, date)`: cache hit → fetch from provider → on failure mark txn "rate pending".
- **FR-FX-04** Frankfurter returns the nearest prior weekday rate for non-trading days; the plugin SHALL cache the returned rate against the requested date as-is to avoid repeated lookups.
- **FR-FX-05** When the user switches main currency in settings, no stored data SHALL be recomputed; views SHALL re-render using existing cached rates and trigger backfill for any missing `(date, currency → new_main)` pairs.
- **FR-FX-06** FX provider SHALL be abstracted behind an `FxProvider` interface so it can be replaced.

### 5.5 Transfers

- **FR-TRANSFER-01** A transfer SHALL be modelled as a pair of txns sharing the same `transfer_id`, on different accounts, with opposite signs.
- **FR-TRANSFER-02** `transfer_id` SHALL be a non-empty string when set, empty otherwise. Format: opaque user/CSV-supplied id (e.g. `t-2026-05-08-001`).
- **FR-TRANSFER-03** On import and on edit, the plugin SHALL validate each non-empty `transfer_id`:
  - Exactly two txns share the id (after import; orphans tolerated only between imports — see FR-TRANSFER-04).
  - The two txns reference different `account_id`s.
  - The signs of `original_amount` are opposite.
  - The two txns' `amount_in_main` (converted) match within a tolerance of 1% (covers FX timing differences).
  - Dates differ by ≤ 7 days (covers settlement lag).
- **FR-TRANSFER-04** A txn with a `transfer_id` whose pair is not yet present SHALL be flagged as "orphan transfer" in the UI but NOT block import. When the matching half is later imported, the pair SHALL auto-link and the orphan flag clear.
- **FR-TRANSFER-05** Validation failures (other than orphan) SHALL surface in the UI with explicit reason and SHALL NOT block import; affected rows flagged "invalid transfer".
- **FR-TRANSFER-06** Transfers (paired or orphan) SHALL be excluded by default from:
  - Income vs expense pie
  - Expense by category pie
  - Income by category pie
  - Cashflow widget bars and net line
  - Income/expense totals
- **FR-TRANSFER-07** Transfers SHALL always be included in account balance calculations (per FR-ACCT-06).
- **FR-TRANSFER-08** Dashboard SHALL include a dedicated "Transfers" section: a sortable table of paired+orphan transfers with columns date, from-account, to-account, original amount, currency, amount in main, status (paired / orphan / invalid).
- **FR-TRANSFER-09** Editing one half of a paired transfer SHALL prompt: "Edit pair together" (default) or "Unlink and edit only this row" (clears `transfer_id` on both halves).
- **FR-TRANSFER-10** Soft-deleting one half of a paired transfer SHALL soft-delete both halves atomically.

### 5.6 Filters

- **FR-FILTER-01** A single shared filter store (Zustand) SHALL hold: `dateRange, categories[], accounts[], currencies[], includeDeleted`.
- **FR-FILTER-02** Date-range filter SHALL support: presets (this month, last month, YTD, last 12 months, all time) and custom range picker.
- **FR-FILTER-03** Clicking a pie segment SHALL toggle that category into/out of the active `categories[]` filter; visual state SHALL reflect active filters.
- **FR-FILTER-04** All dashboard widgets and the txn table SHALL subscribe to the shared filter store and re-render on change.
- **FR-FILTER-05** A "Clear filters" action SHALL reset all filters to defaults.

### 5.7 Dashboard

- **FR-DASH-01** Plugin SHALL register a `FinanceView` (`ItemView`) opened in the right sidebar via a ribbon icon and command.
- **FR-DASH-02** Dashboard SHALL display: balance widget, cashflow widget, three pies (expense vs income total, expense by category, income by category), txn table.
- **FR-DASH-03** Balance widget SHALL show total in main currency, with a toggle "All accounts" ↔ per-account dropdown. Per-account view SHALL show that account's balance plus a small change-since-prior-period indicator for the active date range.
- **FR-DASH-04** Cashflow widget SHALL render months on the x-axis (within the active date range), grouped bars for income and expense, and an overlaid line for net (income − expense), all in main currency.
- **FR-DASH-05** All amounts SHALL be formatted using the user's locale and the main currency's symbol.
- **FR-DASH-06** Empty state: when no txns match filters, widgets SHALL show a clear empty-state message, not a broken chart.

### 5.8 Table

- **FR-TABLE-01** Table columns: date, account, category, description, original amount, original currency, amount in main currency, actions (edit, delete).
- **FR-TABLE-02** Sortable columns: date, name (description), category, account, original amount, amount in main.
- **FR-TABLE-03** Default sort: date descending.
- **FR-TABLE-04** Table SHALL paginate or virtualise if >500 rows visible to keep render <100ms.
- **FR-TABLE-05** Row click SHALL open the edit form pre-filled.

### 5.9 Settings

- **FR-SETTINGS-01** Settings tab SHALL expose: main currency (dropdown of supported currencies), soft-delete retention days (integer, default 30), FX provider (read-only "Frankfurter" in v1), "Download sample CSV" button, "Re-fetch missing FX rates" button, vault-relative DB path (read-only).
- **FR-SETTINGS-02** Changing main currency SHALL trigger FX backfill for any missing pairs and re-render dashboard.

## 6. Non-Functional Requirements

- **NFR-PLAT-01** Desktop-only. `isDesktopOnly: true` in `manifest.json`. `minAppVersion: 1.5.0`.
- **NFR-PERF-01** Dashboard initial render SHALL complete <500ms for a dataset of 10,000 txns on a 2020-class laptop.
- **NFR-PERF-02** Filter change SHALL re-render all widgets <150ms for the same dataset.
- **NFR-PERF-03** CSV import SHALL process 10,000 rows <5s (excluding FX backfill network time).
- **NFR-STORAGE-01** Database SHALL persist as a single sqlite blob at `<vault>/.jim/finance/db.sqlite` using sql.js (WASM).
- **NFR-STORAGE-02** Saves SHALL be debounced (2s after last mutation) to limit write churn. A save SHALL also be flushed on view close and plugin unload.
- **NFR-STORAGE-03** sql.js WASM SHALL be lazy-loaded on first opening of the FinanceView, not at plugin load.
- **NFR-STORAGE-04** Schema SHALL be versioned via `PRAGMA user_version`; migrations SHALL be a sequenced array applied in order.
- **NFR-BUNDLE-01** Plugin bundle SHALL stay under 1.5 MB minified `main.js` (excluding sql.js WASM, loaded separately).
- **NFR-SEC-01** No PII or txn content SHALL be logged above debug level.
- **NFR-SEC-02** No outbound network calls EXCEPT to the configured FX provider endpoint.
- **NFR-UX-01** All user-visible errors SHALL surface via Obsidian `Notice` plus structured log; the UI SHALL never show a raw stack trace.
- **NFR-TEST-01** Pure logic (FX conversion, dedup hashing, balance computation, filter reducers, CSV row validation) SHALL have unit tests with Vitest. Target ≥80% line coverage on these modules.

## 7. Data Model (Logical)

```
accounts(
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  color           TEXT,
  archived_at     INTEGER,
  created_at      INTEGER NOT NULL,
  updated_at      INTEGER NOT NULL
)

opening_balances(
  id              TEXT PRIMARY KEY,
  account_id      TEXT NOT NULL REFERENCES accounts(id),
  date            TEXT NOT NULL,           -- ISO yyyy-mm-dd
  amount          REAL NOT NULL,           -- in account's original currency
  currency        TEXT NOT NULL,
  note            TEXT
)

transactions(
  id                TEXT PRIMARY KEY,      -- internal: hash(date, amount, currency, desc, account)
  transaction_id    TEXT,                  -- optional: bank-provided external id; UNIQUE when non-empty
  date              TEXT NOT NULL,         -- ISO yyyy-mm-dd
  original_amount   REAL NOT NULL,         -- signed; negative = expense
  original_currency TEXT NOT NULL,
  category          TEXT NOT NULL,
  description       TEXT NOT NULL,
  account_id        TEXT NOT NULL REFERENCES accounts(id),
  transfer_id       TEXT,                  -- NULL or non-empty pair id
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  deleted_at        INTEGER
)

fx_rates(
  date     TEXT NOT NULL,
  base     TEXT NOT NULL,
  quote    TEXT NOT NULL,
  rate     REAL NOT NULL,
  fetched_at INTEGER NOT NULL,
  PRIMARY KEY (date, base, quote)
)

settings(
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
)
```

Indexes: `transactions(date)`, `transactions(account_id)`, `transactions(category)`, `transactions(deleted_at)`, `transactions(transfer_id)`, UNIQUE partial index on `transactions(transaction_id) WHERE transaction_id IS NOT NULL`.

## 8. External Interfaces

### 8.1 Frankfurter FX API

- Base: `https://api.frankfurter.dev/v1`
- Single date: `GET /{date}?base={base}&symbols={quote}`
- Range: `GET /{start}..{end}?base={base}&symbols={quote1,quote2,...}`
- No auth, no quota; soft anti-abuse rate limit. Plugin SHALL batch by date range and serialise calls.
- Failure modes: HTTP error → mark "rate pending", retry on user action or next import.

### 8.2 CSV Schema

**Format rules**:

- Encoding: UTF-8 only.
- Field separator: `,` (comma).
- Header row: required, exact column names as below, lowercase snake_case, exact order.
- Decimal separator: `.` (dot) only.
- Thousand separators: forbidden (`1234.56` valid, `1,234.56` invalid).
- Date format: ISO 8601 `yyyy-mm-dd` only.
- Sign convention: signed `amount`; negative = expense, positive = income.

**Columns** (all required, in this order):

| #   | Name             | Type    | Constraints                                                                                           | Example              |
| --- | ---------------- | ------- | ----------------------------------------------------------------------------------------------------- | -------------------- |
| 1   | `date`           | string  | ISO `yyyy-mm-dd`, valid calendar date, not in future                                                  | `2026-05-08`         |
| 2   | `amount`         | decimal | Signed; non-zero; up to 2 fractional digits; no thousands sep                                         | `-42.50`             |
| 3   | `currency`       | string  | ISO 4217 3-letter uppercase                                                                           | `USD`                |
| 4   | `category`       | string  | Non-empty; trimmed                                                                                    | `Groceries`          |
| 5   | `description`    | string  | Non-empty; trimmed; commas inside MUST be quoted per RFC 4180                                         | `Whole Foods Market` |
| 6   | `account`        | string  | Non-empty; trimmed                                                                                    | `Chase Checking`     |
| 7   | `transaction_id` | string  | Optional; empty = none; non-empty = bank-provided external id used as strong dedup key (FR-IMPORT-05) | `BANK-TXN-998877`    |
| 8   | `transfer_id`    | string  | Optional; empty = not a transfer; non-empty = pair key shared by both halves of a transfer            | `t-2026-05-08-001`   |

**Example**:

```csv
date,amount,currency,category,description,account,transaction_id,transfer_id
2026-05-08,-42.50,USD,Groceries,Whole Foods Market,Chase Checking,BANK-TXN-998877,
2026-05-09,2500.00,USD,Salary,ACME Corp Payroll,Chase Checking,BANK-TXN-998901,
2026-05-09,-12.30,EUR,Coffee,Cafe Central,Revolut EUR,,
2026-05-10,-500.00,USD,Transfer,To Savings,Chase Checking,BANK-TXN-999001,t-2026-05-10-001
2026-05-10,500.00,USD,Transfer,From Checking,Chase Savings,BANK-TXN-999002,t-2026-05-10-001
```

**Sample CSV**: shipped with plugin, downloadable from settings (FR-IMPORT-01).

### 8.3 Obsidian APIs

- `Plugin`, `ItemView`, `WorkspaceLeaf`, `Vault` (DB blob read/write), `Notice`, `addRibbonIcon`, `addCommand`, `PluginSettingTab`, `loadData` / `saveData` (non-secret config mirror).

## 9. UI / UX

- One sidebar view, three vertical sections: Header (filters, currency selector, import button), Widgets row (balance, cashflow), Charts row (3 pies), Table.
- Form for txn edit opens as an Obsidian `Modal`.
- Account management opens as a Modal from settings.
- All chart colors SHALL pull from Obsidian CSS variables for light/dark theme parity; account colors override where applicable.
- Lucide icons matching Obsidian's icon set.

## 10. Constraints & Assumptions

- Single user, single vault. No concurrent writers to the sqlite blob.
- User accepts that `.jim/finance/db.sqlite` is a binary blob and will not diff cleanly in vault sync.
- Frankfurter covers the user's currency set (~30 majors). Exotic currencies require a future provider swap.
- FX precision: REAL (double). Acceptable error for personal finance.
- All dates handled as ISO `yyyy-mm-dd` strings in the dates column; `date-fns` for arithmetic.

## 11. Tech Stack (locked)

- TypeScript 5 strict, React 18, esbuild, pnpm
- sql.js (WASM, persisted blob)
- Zustand (filter + UI state)
- Recharts (pies, cashflow)
- papaparse (CSV)
- Zod (row validation)
- date-fns
- Tailwind CSS (scoped under `.jim-root` / `.jim-finance-root`)
- lucide-react

## 12. Risks

| Risk                                    | Likelihood | Impact | Mitigation                                                      |
| --------------------------------------- | ---------- | ------ | --------------------------------------------------------------- |
| sql.js WASM load slow on cold start     | Med        | Med    | Lazy-load on view open; show loading state                      |
| Frankfurter outage                      | Low        | Low    | Cache; "rate pending" badge; manual retry; provider abstraction |
| User imports very large CSV (>50k rows) | Low        | Med    | Stream parse; warn at import; virtualise table                  |
| Vault sync corrupts sqlite blob         | Low        | High   | Save on close + debounce; document sync caveat in README        |
| Bundle size overrun (Recharts + sql.js) | Med        | Med    | Tree-shake Recharts imports; lazy-load WASM                     |

## 13. Open Questions

1. Whether opening-balance entries are denominated in account's currency only, or any currency. (Current draft: any.)
2. Whether to surface a "FX rate inspector" UI for transparency/debugging.
3. Locale source: Obsidian setting vs OS vs explicit plugin setting.

## 14. Acceptance Criteria (high level)

- User can import the sample CSV without errors and see populated dashboard within 5 seconds.
- Switching main currency updates all widgets without re-importing.
- Clicking a pie segment filters the table and other charts to that category.
- Editing a txn updates the dashboard live.
- Soft-deleted txns disappear from default views and reappear with the toggle.
- Closing and reopening Obsidian preserves all data.
- Importing a paired transfer creates two linked txns, excluded from income/expense pies and cashflow but reflected in both account balances.
- Importing one half of a transfer shows it as "orphan"; importing the other half later auto-pairs them.
- Re-importing a CSV in which bank descriptions have changed but `transaction_id` is unchanged SHALL NOT create duplicates.
