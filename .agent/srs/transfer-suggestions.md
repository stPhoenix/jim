# SRS — Transfer Pair Suggestions

**Status**: Draft v0.1
**Date**: 2026-05-15
**Owner**: bohdansapovsky@gmail.com
**Depends on**: [finance-plugin.md](./finance-plugin.md) — extends §5.5 Transfers.

---

## 1. Purpose

Real-world bank CSVs rarely carry a shared `transfer_id` across the two halves of an inter-account transfer. The outgoing side typically shows a description like _"Sending money to \*\*\*1111"_ while the incoming side shows _"Thank you payment"_ (or similar). The only reliably overlapping fields are **date** and **amount** (with sign flipped, possibly across currencies).

This document specifies a **suggestion engine** that detects likely transfer pairs from already-imported txns, surfaces them to the user with a confidence badge, and — on user confirmation — assigns a shared `transfer_id` so the pair is excluded from income/expense aggregations per existing FR-TRANSFER-06.

The engine is **never auto-linking**. All pair assignments require explicit user action.

## 2. Scope

### In Scope (v1 of this feature)

- On-the-fly detection of candidate pairs across all non-deleted txns where both halves have empty `transfer_id`.
- Scoring + confidence bucketing using amount match, date proximity, description hints.
- A "Suggested transfers" UI panel inside the dashboard's existing Transfers section.
- Per-pair actions: **Link**, **Skip (session-only)**, **Pick other counterparty**.
- A configurable date window (default 5 days, settable 0..30; 0 = feature off).
- Cross-currency matching via FX-converted main amount.
- Re-entry of suggestions after a user unlinks a paired transfer.

### Out of Scope (v1 of this feature)

- Multi-leg transfers (3+ accounts in one logical transfer).
- Persisted "skipped" decisions across sessions (no schema column for it; re-suggesting is cheap).
- Bulk-accept ("link all High-confidence pairs"). Each pair confirmed individually.
- Machine-learning ranking. Heuristics only.
- Auto-linking with no user gate, at any confidence level.

## 3. Definitions

| Term              | Meaning                                                                                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------ |
| Candidate pair    | Two non-deleted txns, on different accounts, opposite signs, both with empty `transfer_id`, that pass the amount-match hard requirement and lie within the date window. |
| Confidence bucket | One of `High` / `Medium` / `Low`. See §5.2.                                                                                                                             |
| Suggestion window | Integer days `D ∈ [0, 30]`. Setting; default 5. Pairs with `                                                                                                            | date(a) - date(b) | > D` are not candidates. |
| Description hint  | A regex or token match on either txn's `description` that raises confidence. Never required.                                                                            |
| Session skip      | In-memory dismissal of a pair; cleared on view close / plugin reload. Not persisted.                                                                                    |

## 4. Users

Same as parent SRS: single Obsidian-vault user managing personal finances. Specifically targeting users who import CSVs from multiple bank/card accounts whose exports do **not** include a transfer id column.

## 5. Functional Requirements

### 5.1 Candidate Detection

- **FR-TS-01** The plugin SHALL maintain a **derived** list of candidate transfer pairs computed on demand from the current `transactions` set. There SHALL be no new persisted table or column for candidates.
- **FR-TS-02** A txn `t` SHALL be **eligible** for candidate generation iff:
  - `t.deleted_at IS NULL`,
  - `t.transfer_id IS NULL OR t.transfer_id = ''`,
  - the suggestion window setting `D > 0`.
- **FR-TS-03** Given the set of eligible txns, the plugin SHALL form the set of candidate pairs `(a, b)` where all of the following hold:
  - `a.account_id ≠ b.account_id`,
  - `sign(a.original_amount) ≠ sign(b.original_amount)` (one negative, one positive; zero is rejected by CSV schema),
  - `|days(a.date − b.date)| ≤ D`,
  - **Amount match** (hard): `|amount_in_main(a) + amount_in_main(b)| / max(|amount_in_main(a)|, |amount_in_main(b)|) ≤ 0.01` (1% tolerance, covers FX timing slippage).
- **FR-TS-04** Candidate generation SHALL run:
  - After every successful CSV import,
  - After any txn edit that touches `date`, `original_amount`, `original_currency`, `account_id`, or `transfer_id`,
  - After every soft-delete / restore,
  - After the user changes the suggestion-window setting,
  - On first FinanceView open when txns exist and `D > 0`.
- **FR-TS-05** Candidate generation SHALL complete in <200 ms for 10,000 eligible txns (heuristic O(N log N) via date-sorted sweep with amount bucketing).

### 5.2 Scoring & Confidence

- **FR-TS-06** Each candidate pair SHALL be assigned a confidence bucket using the following rules, evaluated in order; first match wins:
  - **High** —
    - `|days(a.date − b.date)| ≤ 1`, AND
    - `|amount_in_main(a) + amount_in_main(b)| / max(|amount_in_main(a)|, |amount_in_main(b)|) ≤ 0.001` (≤ 0.1%), AND
    - at least one description hint matches (see FR-TS-07).
  - **Medium** —
    - `|days(a.date − b.date)| ≤ 2`, AND
    - amount match within 0.5%, AND
    - (description hint OR same `original_currency`).
  - **Low** — any remaining candidate that satisfies the hard requirements in FR-TS-03.
- **FR-TS-07** Description hints are computed on the **lowercased trimmed** `description` of either txn. The plugin SHALL recognise:
  - **Keyword hint**: presence of any of: `transfer`, `payment`, `thank you`, `thank u`, `to savings`, `from savings`, `to checking`, `from checking`, `to credit`, `from credit`, `xfer`, `e-transfer`, `ach`, `wire`.
  - **Account-name hint**: the other txn's `account.name` (lowercased) appears as a substring in this txn's `description`.
  - **Last-4 digit hint**: a regex match `/\b\d{4}\b` in one description, where the captured 4 digits also appear in the other txn's `account.name` (e.g. `***1111` ↔ account named `Visa 1111`).
  - The keyword list SHALL be hard-coded in v1 (not user-editable). Open Q in §11.
- **FR-TS-08** A txn SHALL be allowed to appear in multiple candidate pairs simultaneously (the heuristic does not force uniqueness). The UI (FR-TS-12) is responsible for presenting alternates.

### 5.3 Linking

- **FR-TS-09** On user "Link" action for a candidate pair `(a, b)`:
  - The plugin SHALL generate a fresh `transfer_id` using a UUID v4 (via existing `src/util/secure-random-id` helper).
  - The plugin SHALL update both `a` and `b`: set `transfer_id`, bump `updated_at`, persist via FinanceDb. Wrap in `BEGIN`/`COMMIT`.
  - The plugin SHALL re-run candidate detection (FR-TS-04) and remove `a`, `b` from the suggestion list.
  - The plugin SHALL emit a `Notice` `"Linked transfer: <amount> <currency> · <from account> → <to account>"`.
  - Both rows SHALL immediately drop out of income/expense aggregations per existing FR-TRANSFER-06.
- **FR-TS-10** Linking SHALL NOT alter `original_amount`, `original_currency`, `description`, `category`, `account_id`, `transaction_id`, `date`, `created_at`, or `deleted_at` on either txn.
- **FR-TS-11** Linking SHALL be undoable via the existing **FR-TRANSFER-09** "Unlink and edit only this row" flow (clears `transfer_id` on both halves). The unlinked pair SHALL re-enter the candidate list on the next recompute provided heuristic still matches.

### 5.4 UI

- **FR-TS-12** The dashboard's **Transfers section** (FR-TRANSFER-08) SHALL render a collapsible subsection **"Suggested transfers"** above the existing paired/orphan table. Subsection is hidden when:
  - The suggestion-window setting `D = 0`, OR
  - There are zero candidate pairs.
- **FR-TS-13** Each candidate pair row SHALL display:
  - Left side (the outflow): `date | account | description | original amount + currency | amount in main`
  - Right side (the inflow): `date | account | description | original amount + currency | amount in main`
  - Centre: `Δ days` indicator, **confidence badge** (`High` / `Medium` / `Low` with distinct colour), action buttons `[Link]`, `[Skip]`, `[Pick other]`.
- **FR-TS-14** Default sort order SHALL be: confidence (High → Low) then ascending date of the earlier half then ascending `amount_in_main`.
- **FR-TS-15** The **`[Skip]`** action SHALL remove the candidate pair from the visible list for the current session only (in-memory `Set<pairKey>` where `pairKey = ${minTxnId}|${maxTxnId}`). Skipped pairs SHALL reappear on FinanceView reopen or plugin reload.
- **FR-TS-16** The **`[Pick other]`** action SHALL expand an inline panel listing all **other** candidate pairs that share one txn with the focused pair, ranked by confidence then `Δ days`. Linking from this expanded view SHALL behave identically to FR-TS-09 and SHALL collapse the panel.
- **FR-TS-17** Empty state: when `D > 0` and zero candidates exist, the subsection title SHALL still render but the body SHALL show a one-line muted hint: `"No transfer suggestions. Increase the suggestion window in settings if you expect more."`.
- **FR-TS-18** All suggestion-list interactions SHALL flow through the existing Zustand filter / UI stores; the suggestion list itself MAY live in a dedicated `useTransferSuggestionsStore` slice or be derived inside the existing UI store — implementer's choice, but it SHALL NOT cause unrelated widgets to re-render on suggestion-list changes.

### 5.5 Settings

- **FR-TS-19** The settings tab SHALL expose `"Transfer suggestion window (days)"` — integer input, default `5`, range `0..30`, with help text: _"Maximum days between two CSV rows for them to be suggested as a transfer pair. Set to 0 to disable suggestions."_
- **FR-TS-20** Changing this setting SHALL trigger candidate regeneration (FR-TS-04) and persist via the existing settings table.

### 5.6 Persistence & State

- **FR-TS-21** No new sqlite tables, columns, or indexes are introduced. The feature operates entirely on existing `transactions` rows.
- **FR-TS-22** The suggestion-window setting SHALL be stored in the existing `settings` key/value table under key `transfer_suggestion_window_days`.
- **FR-TS-23** Session-skipped pair keys SHALL NOT be persisted to sqlite or to `loadData`/`saveData`. They live in Zustand store memory only.

## 6. Non-Functional Requirements

- **NFR-TS-PERF-01** Candidate detection SHALL run in <200 ms for 10,000 eligible txns on a 2020-class laptop. Implementation SHALL avoid O(N²) by sorting by `amount_in_main` magnitude and using a two-pointer / hash-bucket sweep; date-window filtering is a secondary constant-factor pass.
- **NFR-TS-PERF-02** UI render of the Suggested-transfers subsection SHALL stay <100 ms for up to 200 candidate pairs (typical case after a multi-account import is dozens, not thousands).
- **NFR-TS-CORRECT-01** A txn that is hard-deleted, soft-deleted, or has a non-empty `transfer_id` SHALL NEVER appear in any candidate pair.
- **NFR-TS-UX-01** The user SHALL be able to dismiss the entire suggestion subsection in one click (collapse), and that collapsed state SHALL persist via the existing `uiPrefsStore` (cross-session UI prefs).
- **NFR-TS-SEC-01** No outbound network calls are added by this feature. FX-converted amounts come from existing cache.
- **NFR-TS-TEST-01** Pure logic (eligibility filter, hard amount-match, confidence bucketing, description-hint regexes, pair-key generation) SHALL have unit tests with Vitest. Target ≥90% line coverage on these modules.

## 7. Data Model

**No schema changes.** This feature derives candidates from existing `transactions` rows and reuses the existing `transfer_id` column on link.

The only new persisted bit is the settings key/value row:

```
INSERT INTO settings (key, value) VALUES ('transfer_suggestion_window_days', '5');
```

## 8. External Interfaces

None. Self-contained inside the plugin. Reuses existing FX cache for cross-currency comparison; no new fetches.

## 9. UI / UX Mock (textual)

```
┌─ Transfers ─────────────────────────────────────────────────────────────────┐
│                                                                             │
│  ▼ Suggested transfers (3)                                                  │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │ [HIGH]  Δ 0 days                                                    │    │
│  │   2026-05-08 · Chase Checking · "Sending money to ***1111"          │    │
│  │   −500.00 USD  (−500.00 USD in main)                                │    │
│  │   2026-05-08 · Chase Visa 1111 · "Thank you payment"                │    │
│  │   +500.00 USD  (+500.00 USD in main)                                │    │
│  │                                            [Link] [Skip] [Pick other]│   │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │ [MED]   Δ 1 day                                                     │    │
│  │   ...                                                               │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                             │
│  ▶ Paired transfers (42)                                                    │
│  ▶ Orphan transfers (1)                                                     │
└─────────────────────────────────────────────────────────────────────────────┘
```

Confidence badge colours pull from Obsidian CSS vars: High → `--color-green`, Medium → `--color-yellow`, Low → `--text-muted`.

## 10. Risks

| Risk                                                                                                       | Likelihood | Impact | Mitigation                                                                                                |
| ---------------------------------------------------------------------------------------------------------- | ---------- | ------ | --------------------------------------------------------------------------------------------------------- |
| False-positive suggestions (same-day same-amount unrelated txns, e.g. two $50 lunches paid from two cards) | Med        | Low    | Never auto-link; user-gated; show full both-side detail; confidence buckets convey uncertainty            |
| User accepts a wrong pair                                                                                  | Med        | Low    | Unlink path already exists (FR-TRANSFER-09); unlinked pair re-enters suggestions                          |
| Suggestion list grows huge after multi-year multi-account import                                           | Low        | Med    | Default window of 5 days bounds the cross-join; UI virtualises rows; confidence sort surfaces best first  |
| Cross-currency amount drift exceeds 1% on volatile FX days                                                 | Low        | Low    | Tolerance is configurable in code; can revisit if reports come in; FX cache backfills missing pairs first |
| Description-hint keyword list misses non-English banks                                                     | Med        | Low    | Open Q §11 to make user-editable in v2; v1 hints are boosters, not requirements                           |

## 11. Open Questions

1. Should the description-hint keyword list be user-editable in settings (e.g. for non-English banks or unusual statement wording)? Current draft: hard-coded in v1, defer to v2.
2. Should there be a "bulk-accept all High-confidence pairs" action? Current draft: no — explicit per-pair confirmation only. Revisit if user feedback shows tedium on first multi-CSV import.
3. Should "Skip" be persisted (e.g. as a `transfer_suggestion_skips` table) so dismissed pairs do not reappear on every reopen? Current draft: session-only, no persistence. Trade-off: simpler schema vs. mild repeat-dismissal annoyance.
4. Cross-currency: confirm the canonical comparison key is `amount_in_main` (post-FX), not `original_amount`. Current draft: yes — that is the only way to match a USD outflow against an EUR inflow.
5. Should multi-leg transfers (e.g. Checking → Savings → Investing on same day for the same amount) be detected as a chain? Current draft: out of scope v1, suggest only pairwise.

## 12. Acceptance Criteria

- Importing a checking-account CSV with `"Sending money to ***1111", −500.00 USD, 2026-05-08` and a credit-card CSV with `"Thank you payment", +500.00 USD, 2026-05-08`, both with empty `transfer_id`, SHALL produce one **High** confidence suggestion in the Suggested-transfers subsection.
- Clicking **Link** on that suggestion SHALL write a fresh UUID `transfer_id` to both rows, remove the pair from the suggestion list, surface it under "Paired transfers", and immediately exclude both rows from the expense and income pies and from the cashflow widget.
- The same scenario across currencies (e.g. `−420.00 USD` checking outflow vs `+385.00 EUR` Revolut inflow on the same day, where ECB rate makes them equivalent within 1%) SHALL also produce a suggestion (confidence depends on description hints).
- Clicking **Skip** on a pair SHALL remove it from view for the session; closing and reopening the FinanceView SHALL restore the pair to the suggestion list (since FR-TS-23 forbids persistence).
- Clicking **Pick other** on a pair where the outflow txn matches two different inflow txns SHALL expand alternates ranked by confidence; linking any one SHALL collapse the panel and remove all alternates referencing the linked outflow.
- Unlinking a paired transfer via FR-TRANSFER-09 SHALL cause that pair to reappear in the suggestion list on the next recompute provided the heuristic still matches.
- Setting "Transfer suggestion window (days)" to `0` SHALL hide the Suggested-transfers subsection entirely and skip candidate generation.

## 13. Implementation Notes (non-normative)

- New module proposal: `src/transfers/suggestions.ts` — pure logic for eligibility filtering, amount-match check, confidence bucketing. Unit-tested.
- New module proposal: `src/transfers/descriptionHints.ts` — keyword list + regex helpers + account-name and last-4 detection. Unit-tested.
- New UI module proposal: `src/ui/widgets/TransfersSection/SuggestedTransfersPanel.tsx` (or inside existing `TransfersSection/`). Story coverage: empty / few / many / mixed-currency / multi-candidate-conflict.
- New Zustand slice proposal: `src/state/transferSuggestionsStore.ts` — holds derived candidate list + session skip set + collapsed/expanded UI state. Recomputes on transactions store change via subscription.
- Linking action SHALL flow through the existing transactions adapter (`bulkUpdate` or a dedicated `linkTransferPair(a, b)` helper) so the debounced flush + `updated_at` bump come for free.
