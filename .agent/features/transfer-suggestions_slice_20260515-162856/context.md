# Context — Transfer Pair Suggestions

Source: [.agent/srs/transfer-suggestions.md](../../srs/transfer-suggestions.md)
Parent SRS: [.agent/srs/finance-plugin.md](../../srs/finance-plugin.md) — extends §5.5 Transfers.
Date captured: 2026-05-15.

## Scope

Heuristic suggestion engine that detects likely transfer pairs from already-imported transactions and surfaces them in the dashboard for user-gated linking.

- Derived on-the-fly from existing `transactions` rows. No new tables or columns.
- Pairs both halves with empty `transfer_id`, opposite signs, different accounts, within configurable date window.
- Cross-currency matching via FX-converted main amount (reuses existing FX cache).
- User-gated only: never auto-link at any confidence.
- Per-pair actions: Link, Skip (session-only), Pick other counterparty.
- Re-suggests after unlink (FR-TRANSFER-09) if heuristic still matches.

## Out of scope

- Multi-leg transfers (3+ accounts in one logical transfer).
- Persisting "Skipped" decisions across sessions.
- Bulk-accept ("link all High-confidence pairs").
- Machine-learning ranking.
- Auto-link at any confidence — explicit user action mandatory.
- New persisted tables/columns/indexes beyond the existing `settings` key/value row.
- New outbound network calls.

## Actors

- **Vault user** — single Obsidian-vault owner managing personal finances; specifically users who import CSVs from multiple bank/card accounts whose exports lack a transfer-id column.

## Functional requirements

### Candidate detection

- **FR-TS-01** Maintain a derived list of candidate transfer pairs computed on demand from current `transactions`. No new persisted table or column for candidates.
- **FR-TS-02** A txn `t` is eligible iff `t.deleted_at IS NULL`, `t.transfer_id` is null or empty, and the suggestion-window setting `D > 0`.
- **FR-TS-03** Candidate pair `(a, b)` requires: different `account_id`; opposite signs on `original_amount`; `|days(a.date − b.date)| ≤ D`; amount match `|amount_in_main(a) + amount_in_main(b)| / max(|amount_in_main(a)|, |amount_in_main(b)|) ≤ 0.01`.
- **FR-TS-04** Recompute candidates after: successful CSV import; any txn edit touching `date`, `original_amount`, `original_currency`, `account_id`, or `transfer_id`; soft-delete / restore; suggestion-window setting change; first FinanceView open when txns exist and `D > 0`.
- **FR-TS-05** Candidate generation completes in <200 ms for 10,000 eligible txns (O(N log N) via date-sorted sweep with amount bucketing).

### Scoring & confidence

- **FR-TS-06** Each pair receives a confidence bucket, first-match-wins, in order: **High** (Δdays ≤ 1 AND amount tolerance ≤ 0.1% AND at least one description hint); **Medium** (Δdays ≤ 2 AND amount tolerance ≤ 0.5% AND (description hint OR same `original_currency`)); **Low** (any remaining candidate satisfying FR-TS-03).
- **FR-TS-07** Description hints computed on lowercased trimmed `description` of either txn: keyword hint (any of `transfer`, `payment`, `thank you`, `thank u`, `to savings`, `from savings`, `to checking`, `from checking`, `to credit`, `from credit`, `xfer`, `e-transfer`, `ach`, `wire`); account-name hint (other txn's lowercased `account.name` appears as substring); last-4-digit hint (regex `\b\d{4}\b` in one description, captured digits appear in other txn's `account.name`). Keyword list is hard-coded in v1.
- **FR-TS-08** A txn MAY appear in multiple candidate pairs; uniqueness is not forced. The UI handles alternates (see FR-TS-16).

### Linking

- **FR-TS-09** "Link" action: generate fresh UUID v4 (via existing `src/util/secure-random-id`); update both rows — set `transfer_id`, bump `updated_at`, persist via FinanceDb wrapped in `BEGIN`/`COMMIT`; re-run candidate detection (FR-TS-04) and remove `a`, `b` from suggestion list; emit `Notice` `"Linked transfer: <amount> <currency> · <from account> → <to account>"`; both rows immediately drop out of income/expense aggregations per existing FR-TRANSFER-06.
- **FR-TS-10** Linking MUST NOT alter `original_amount`, `original_currency`, `description`, `category`, `account_id`, `transaction_id`, `date`, `created_at`, or `deleted_at` on either txn.
- **FR-TS-11** Linking is undoable via existing FR-TRANSFER-09 "Unlink and edit only this row" (clears `transfer_id` on both halves). Unlinked pair re-enters candidate list on next recompute if heuristic still matches.

### UI

- **FR-TS-12** Dashboard's Transfers section renders a collapsible subsection **"Suggested transfers"** above the existing paired/orphan table. Hidden when `D = 0` or zero candidates.
- **FR-TS-13** Each candidate row displays — left side (outflow): date, account, description, original amount + currency, amount in main; right side (inflow): same fields; centre: Δdays indicator, confidence badge (`High` / `Medium` / `Low` with distinct colours), actions `[Link]`, `[Skip]`, `[Pick other]`.
- **FR-TS-14** Default sort: confidence (High → Low), then ascending date of earlier half, then ascending `amount_in_main`.
- **FR-TS-15** `[Skip]` removes pair from visible list for current session only (in-memory `Set<pairKey>` where `pairKey = ${minTxnId}|${maxTxnId}`). Skipped pairs reappear on FinanceView reopen or plugin reload.
- **FR-TS-16** `[Pick other]` expands an inline panel listing all other candidate pairs sharing one txn with the focused pair, ranked by confidence then Δdays. Linking from this view behaves identically to FR-TS-09 and collapses the panel.
- **FR-TS-17** Empty state: when `D > 0` and zero candidates, render subsection title with body muted hint `"No transfer suggestions. Increase the suggestion window in settings if you expect more."`.
- **FR-TS-18** Suggestion-list interactions flow through existing Zustand stores; MAY live in a dedicated `useTransferSuggestionsStore` slice or be derived in existing UI store. Implementation MUST NOT cause unrelated widgets to re-render on suggestion-list changes.

### Settings

- **FR-TS-19** Settings tab exposes `"Transfer suggestion window (days)"` — integer input, default `5`, range `0..30`, help text `"Maximum days between two CSV rows for them to be suggested as a transfer pair. Set to 0 to disable suggestions."`.
- **FR-TS-20** Changing the setting triggers candidate regeneration (FR-TS-04) and persists via the existing settings table.

### Persistence & state

- **FR-TS-21** No new sqlite tables, columns, or indexes. Feature operates entirely on existing `transactions` rows.
- **FR-TS-22** Suggestion-window setting stored in existing `settings` key/value table under key `transfer_suggestion_window_days`.
- **FR-TS-23** Session-skipped pair keys are NOT persisted (no sqlite, no `loadData`/`saveData`). Memory only.

## Non-functional requirements

- **NFR-TS-PERF-01** Candidate detection <200 ms for 10,000 eligible txns on a 2020-class laptop. Avoid O(N²); sort by `amount_in_main` magnitude with two-pointer / hash-bucket sweep; date-window filter is a secondary constant-factor pass.
- **NFR-TS-PERF-02** UI render of Suggested-transfers subsection <100 ms for up to 200 candidate pairs.
- **NFR-TS-CORRECT-01** A txn that is hard-deleted, soft-deleted, or has a non-empty `transfer_id` MUST NEVER appear in any candidate pair.
- **NFR-TS-UX-01** User can dismiss the entire subsection in one click (collapse); collapsed state persists via existing `uiPrefsStore` (cross-session UI prefs).
- **NFR-TS-SEC-01** No outbound network calls added. FX-converted amounts come from existing cache only.
- **NFR-TS-TEST-01** Pure logic (eligibility filter, hard amount-match, confidence bucketing, description-hint regexes, pair-key generation) MUST have Vitest unit tests, ≥90% line coverage on these modules.

## Constraints

- TypeScript 5 strict, React 18, Zustand, Recharts, sql.js, Tailwind, date-fns — matches existing stack.
- Desktop-only Obsidian plugin (`isDesktopOnly: true`).
- Bundle budget: must not push `main.js` past 1.0 MB; favour reusing existing modules over new deps.
- Reuses existing FX cache for cross-currency comparison; no new FX fetches.
- Reuses existing `src/util/secure-random-id` for UUID generation.
- Linking goes through existing transactions adapter so debounced flush + `updated_at` bump come for free.
- DB writes wrapped in `BEGIN`/`COMMIT` per sql.js standards.
- Must not regress FR-TRANSFER-06 (transfers excluded from income/expense aggregations) or FR-TRANSFER-09 (Unlink and edit only this row).

## Glossary

| Term | Meaning |
|------|---------|
| Candidate pair | Two non-deleted txns, different accounts, opposite signs, both `transfer_id` empty, passing amount-match within date window. |
| Confidence bucket | One of `High` / `Medium` / `Low` per FR-TS-06. |
| Suggestion window | Integer days `D ∈ [0, 30]`; default 5; `D = 0` disables the feature. |
| Description hint | Regex/token match on a txn's `description` that raises confidence. Never required. |
| Session skip | In-memory dismissal of a pair; cleared on FinanceView close / plugin reload. Not persisted. |
| `amount_in_main` | FX-converted txn amount in the user's main currency, used as the canonical comparison key. |
| `pairKey` | Stable identifier `${minTxnId}|${maxTxnId}` used for session-skip set keys. |

## Open questions

1. Should the description-hint keyword list be user-editable in settings (non-English banks, unusual statement wording)? SRS draft: hard-coded in v1, defer to v2.
2. Should there be a "bulk-accept all High-confidence pairs" action? SRS draft: no — explicit per-pair confirmation only.
3. Should "Skip" be persisted (e.g. `transfer_suggestion_skips` table) so dismissed pairs do not reappear on reopen? SRS draft: session-only.
4. Cross-currency: confirm canonical comparison key is `amount_in_main` (post-FX), not `original_amount`. SRS draft: yes.
5. Should multi-leg transfers (Checking → Savings → Investing same day, same amount) be detected as a chain? SRS draft: out of scope v1.
