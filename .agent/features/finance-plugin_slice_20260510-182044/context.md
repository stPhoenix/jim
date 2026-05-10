# Context — Personal Finance Plugin for Obsidian

Source: [.agent/srs/finance-plugin.md](../../srs/finance-plugin.md) (Draft v0.1, 2026-05-10).

## Scope

Desktop-only Obsidian plugin for personal finance. Local-first. CSV import → dashboard with pies, cashflow, balances, sortable txn table. Edit/delete txns inline. Multi-account, multi-currency from v1. Original amount/currency stored verbatim; converted to user-set main currency at view time via cached historical FX rates from Frankfurter (ECB).

## Out of scope

- Mobile platforms.
- Bulk edit / bulk recategorize.
- Budget targets, alerts, forecasting.
- Cloud sync (delegated to user's vault sync).
- Investments, splits.
- AI/LLM features.
- CSV export.

## Actors

- **Primary user** — single Obsidian vault owner managing personal finances. Technical enough to export CSV from a bank or convert one to the plugin's schema.
- **Frankfurter FX API** (`https://api.frankfurter.dev/v1`) — external rate source, no auth, no quota.
- **Obsidian Desktop (Electron renderer)** — host platform. `minAppVersion: 1.5.0`. `isDesktopOnly: true`.

## Functional requirements

### Import

- **FR-01** Settings expose a "Download sample CSV" action.
- **FR-02** Dashboard exposes a CSV file picker for import.
- **FR-03** CSV parsed via papaparse; every row validated against a Zod schema.
- **FR-04** Any row failing validation rejects the entire import; per-row errors (row#, field, reason) surfaced via Notice + log.
- **FR-05** Dedup precedence: (1) strong key on non-empty `transaction_id` exact match (case-sensitive, trimmed); (2) fallback hash of `(date, original_amount, original_currency, description, account)`. Re-importing same CSV must not duplicate.
- **FR-06** On import, collect distinct `(date, original_currency)` pairs, query FX cache, batch-fetch missing rates from FX provider.
- **FR-07** Import succeeds even when FX backfill fails; affected txns flagged "rate pending" with manual retry action.
- **FR-08** Auto-discover new accounts from CSV `account` column; create matching account records (default name = column value).
- **FR-09** On dedup collision, enrich existing row when `transaction_id` or `transfer_id` is empty on existing but non-empty on incoming. Other field mismatches ignored (existing wins).

### Transactions

- **FR-10** Persist every txn with: `id, transaction_id, date, original_amount, original_currency, category, description, account_id, transfer_id, created_at, updated_at, deleted_at`. `id` = dedup hash; `transaction_id` = optional bank-provided external id.
- **FR-11** Original amount and currency must never be mutated by FX conversion.
- **FR-12** Sign convention: negative `original_amount` = expense, positive = income.
- **FR-13** Form for create/edit/soft-delete of a single txn. Editable fields: date, original_amount, original_currency, category, description, account, transfer_id, transaction_id (warned as external bank id).
- **FR-14** Edits bump `updated_at`. Soft delete sets `deleted_at = now()`.
- **FR-15** Daily background sweep hard-deletes rows where `now() - deleted_at > retention_days`.
- **FR-16** "Show deleted" toggle in table surfaces soft-deleted rows within retention window; "Restore" clears `deleted_at`.

### Accounts

- **FR-17** Accounts table: `id, name, color, opening_balance_entries[], archived_at, created_at, updated_at`.
- **FR-18** Rename account; rename must not alter linked txns (linkage by stable id).
- **FR-19** Set color per account (used in widgets).
- **FR-20** Archive account; archived accounts hidden from default selectors and aggregations but txns remain when explicitly selected.
- **FR-21** Each account supports a full opening-balance ledger: ordered list `(date, amount, currency, note)`.
- **FR-22** Account balance at time `t` = sum of opening-balance entries with `entry.date <= t` + sum of non-deleted txns on that account with `txn.date <= t`, all converted to main currency.

### FX

- **FR-23** Default FX provider: Frankfurter, no API key.
- **FR-24** FX rates cached in `fx_rates(date, base, quote, rate, fetched_at, PRIMARY KEY(date, base, quote))`.
- **FR-25** `convert(amount, from, to, date)` lookup: cache hit → fetch from provider → on failure mark txn "rate pending".
- **FR-26** Frankfurter returns nearest prior weekday rate for non-trading days; cache as-is against requested date.
- **FR-27** Switching main currency must not recompute stored data; views re-render using existing cache and trigger backfill for missing pairs.
- **FR-28** FX provider abstracted behind an `FxProvider` interface (replaceable).

### Transfers

- **FR-29** Transfer = pair of txns sharing same `transfer_id`, on different accounts, with opposite signs.
- **FR-30** `transfer_id` non-empty when set, empty otherwise. Format opaque user/CSV-supplied id.
- **FR-31** On import and edit, validate each non-empty `transfer_id`: exactly two txns share id, different `account_id`s, opposite signs of `original_amount`, `amount_in_main` match within 1% tolerance, dates differ by ≤ 7 days.
- **FR-32** Txn with unmatched `transfer_id` flagged "orphan transfer" but not blocking; auto-link and clear flag when matching half is later imported.
- **FR-33** Validation failures (non-orphan) BLOCK the entire import (atomic reject, same semantics as FR-04) and surface per-row errors via Notice + log with explicit reason. (Updated 2026-05-10 from "do not block" per user decision.)
- **FR-34** Transfers (paired or orphan) excluded from income-vs-expense pie, expense-by-category pie, income-by-category pie, cashflow bars / net line, and income/expense totals **when** the dashboard `accounts[]` filter is empty (all accounts view). When the user filters to one or more specific accounts, transfers involving those accounts SHALL be included in those widgets. (Updated 2026-05-10 from "always exclude" per OQ-06 resolution.) Transfers section (FR-36) always shows transfers regardless of filter.
- **FR-35** Transfers always included in account balance calculations.
- **FR-36** Dashboard "Transfers" section: sortable table of paired+orphan transfers with columns date, from-account, to-account, original amount, currency, amount in main, status (paired / orphan / invalid).
- **FR-37** Editing one half of a paired transfer prompts: "Edit pair together" (default) or "Unlink and edit only this row" (clears `transfer_id` on both halves).
- **FR-38** Soft-deleting one half of a paired transfer soft-deletes both halves atomically.

### Filters

- **FR-39** Single shared Zustand filter store: `dateRange, categories[], accounts[], currencies[], includeDeleted`.
- **FR-40** Date-range filter supports presets (this month, last month, YTD, last 12 months, all time) and custom range picker.
- **FR-41** Clicking pie segment toggles category into/out of `categories[]` filter; visual state reflects active filters.
- **FR-42** All dashboard widgets and the txn table subscribe to shared filter store and re-render on change.
- **FR-43** "Clear filters" action resets all filters to defaults.

### Dashboard

- **FR-44** Plugin registers `FinanceView` (`ItemView`) opened in right sidebar via ribbon icon and command.
- **FR-45** Dashboard displays: balance widget, cashflow widget, three pies (expense vs income total, expense by category, income by category), txn table.
- **FR-46** Balance widget shows total in main currency, toggle "All accounts" ↔ per-account dropdown. Per-account view shows account balance + small change-since-prior-period indicator for active date range.
- **FR-47** Cashflow widget renders months on x-axis (within active date range), grouped bars for income and expense, overlaid line for net (income − expense), all in main currency.
- **FR-48** All amounts formatted using user's locale and main currency's symbol.
- **FR-49** Empty state: when no txns match filters, widgets show clear empty-state message, not a broken chart.

### Table

- **FR-50** Table columns: date, account, category, description, original amount, original currency, amount in main currency, actions (edit, delete).
- **FR-51** Sortable columns: date, name (description), category, account, original amount, amount in main.
- **FR-52** Default sort: date descending.
- **FR-53** Table paginates or virtualises if >500 rows visible; render <100ms target.
- **FR-54** Row click opens edit form pre-filled.

### Settings

- **FR-55** Settings tab exposes: main currency dropdown, soft-delete retention days (integer, default 30), FX provider (read-only "Frankfurter" v1), "Download sample CSV" button, "Re-fetch missing FX rates" button, vault-relative DB path (read-only).
- **FR-56** Changing main currency triggers FX backfill for missing pairs and re-renders dashboard.

## Non-functional requirements

- **NFR-01** Desktop-only. `isDesktopOnly: true` in `manifest.json`. `minAppVersion: 1.5.0`.
- **NFR-02** Dashboard initial render < 500 ms for 10,000 txns on a 2020-class laptop.
- **NFR-03** Filter change re-renders all widgets < 150 ms for the same dataset.
- **NFR-04** CSV import processes 10,000 rows < 5 s (excluding FX backfill network time).
- **NFR-05** Database persisted as a single sqlite blob at `<vault>/.jim/finance/db.sqlite` via sql.js (WASM).
- **NFR-06** Saves debounced (2 s after last mutation); flush on view close and plugin unload.
- **NFR-07** sql.js WASM lazy-loaded on first FinanceView open, not at plugin load.
- **NFR-08** Schema versioned via `PRAGMA user_version`; migrations sequenced array applied in order.
- **NFR-09** Plugin bundle < 1.5 MB minified `main.js` (excluding sql.js WASM).
- **NFR-10** No PII or txn content logged above debug level.
- **NFR-11** No outbound network calls except to configured FX provider endpoint.
- **NFR-12** All user-visible errors surface via Obsidian `Notice` + structured log; UI never shows raw stack trace.
- **NFR-13** Pure logic (FX conversion, dedup hashing, balance computation, filter reducers, CSV row validation) ≥ 80% line coverage with Vitest.

## Constraints

- Single user, single vault. No concurrent writers to the sqlite blob.
- `.jim/finance/db.sqlite` is binary; will not diff cleanly in vault sync.
- Frankfurter covers ~30 majors; exotic currencies require future provider swap.
- FX precision: REAL (double). Acceptable for personal finance.
- All dates ISO `yyyy-mm-dd` strings; date-fns for arithmetic.
- Tech stack locked: see [.agent/standards/tech-stack.md](../../standards/tech-stack.md).
- Code conventions locked: see [.agent/standards/code-style.md](../../standards/code-style.md) and [.agent/standards/best-practices.md](../../standards/best-practices.md).
- Field separator `,`; decimal separator `.`; UTF-8 only; thousands separators forbidden.

## Glossary

| Term                   | Meaning                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Txn                    | A single transaction row.                                                                                                            |
| Main currency          | Display currency selected in settings. All charts/totals shown in this.                                                              |
| Original currency      | Currency the txn was actually executed in (per CSV row).                                                                             |
| Account                | Source pool of funds (e.g. "Checking", "Visa"). String identifier from CSV resolved to an account record.                            |
| Opening balance ledger | Per-account list of `(date, amount, currency, note)` entries representing balance baselines prior to or between CSV-covered periods. |
| Soft delete            | Txn flagged `deleted_at`, hidden from default views, hard-purged after retention window.                                             |
| FX rate                | Exchange rate `(date, base, quote) → rate`. ECB reference rate via Frankfurter.                                                      |
| Strong key             | Non-empty `transaction_id` used as primary dedup key.                                                                                |
| Fallback hash          | Hash of `(date, original_amount, original_currency, description, account)` used as dedup key when strong key absent.                 |
| Orphan transfer        | Txn with non-empty `transfer_id` whose pair is not yet present in DB.                                                                |
| Paired transfer        | Two txns sharing a `transfer_id` that pass FR-31 validation.                                                                         |
| Invalid transfer       | Two txns sharing a `transfer_id` that fail FR-31 validation (other than orphan).                                                     |
| Rate pending           | Txn whose FX conversion to main currency is unavailable due to missing rate.                                                         |
| Retention window       | Setting `retention_days` (default 30). Soft-deleted txns purged after this window.                                                   |

## Open questions

Resolved 2026-05-10 by owner:

- **OQ-01** **Resolved → any currency.** Opening-balance entries accept any ISO 4217 currency, not restricted to account primary.
- **OQ-02** **Resolved → yes.** Plugin SHALL surface an "FX rate inspector" UI (delivered by F29 fx-rate-inspector). Lists cached rates with `(date, base, quote, rate, fetched_at)` and supports manual lookup.
- **OQ-03** **Resolved → Obsidian.** Locale source is Obsidian's moment locale (`window.moment.locale()`), with browser default as fallback. No separate plugin setting.
- **OQ-04** **Resolved → configurable.** Accounts table SHALL include `primary_currency` (ISO 4217). User sets at account creation (default = first observed CSV currency for that account) and may change in [F27 account management modal](features/account-mgmt-modal/feature.md). Used as default currency for opening-balance entries and per-account display fallback when main currency is unavailable.
- **OQ-05** **Resolved → ok.** Sweep trigger stays at plugin `onload` + 5 s delay. Manual trigger button in settings retained.
- **OQ-06** **Resolved → conditional exclusion by account scope.** Transfers SHALL be excluded from pies / cashflow / income-expense totals when the dashboard's `accounts[]` filter is empty (all accounts). When a specific account is selected, transfers for that account SHALL be included (they materially change that account's flow). Replaces the earlier "always exclude" interpretation of FR-34. Transfers section (FR-36) always shows transfers regardless of filter.
- **OQ-07** **Resolved → Recharts everywhere.** No uPlot fallback. If cashflow rendering breaches NFR-03 at 24 mo × 10 k txns, optimise within Recharts (downsample, virtualised x-axis) before considering a swap.

No open questions remain at the SRS level. Per-feature docs may still flag local TODOs.
