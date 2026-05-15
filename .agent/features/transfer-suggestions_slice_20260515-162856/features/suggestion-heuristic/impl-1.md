# Impl iteration 1 — F01 suggestion-heuristic

## Summary
New pure-logic module `src/transfers/suggestions.ts` exporting `suggestTransferPairs`, plus `src/transfers/descriptionHints.ts` for keyword/account-name/last-4-digit hint detection. O(N log N) sweep over txns sorted by `|amount_in_main|`, with two-pointer scan bounded by the 1% candidate-amount tolerance. Confidence bucketing follows FR-TS-06 first-match-wins (High → Medium → Low). Both modules are re-exported from `src/transfers/index.ts` for downstream consumers.

## Files touched
- `src/transfers/descriptionHints.ts` — new: pure hint computation (keyword regex, account-name substring, last-4-digit cross-match).
- `src/transfers/suggestions.ts` — new: `suggestTransferPairs`, `pairKey`, exported tolerance/delta-day constants.
- `src/transfers/index.ts` — re-export new symbols.
- `tests/unit/transfers/descriptionHints.test.ts` — new: 9 cases covering keyword boundary, case-insensitivity, account-name, last-4-digit, blank inputs, `anyHint`.
- `tests/unit/transfers/suggestions.test.ts` — new: 19 cases covering AC1–AC10 + perf budget (AC7) + edge cases (zero magnitude, empty/whitespace transfer_id, narrow date window).

## Tests added or updated
- `tests/unit/transfers/descriptionHints.test.ts` — covers hint helpers (supports AC9, AC10).
- `tests/unit/transfers/suggestions.test.ts` — covers AC1 (High pair), AC2a/b (cross-currency Low/Medium with/without hint), AC3a (transfer_id), AC3b (soft-deleted), AC4 (same account), AC5 (same sign), AC6 (D=0), AC7 (10k perf < 200ms), AC8 (multi-pair appearance), AC9 (last-4), AC10 (case-insensitive substring), plus pairKey stability and bucket boundary cases.

## Addressed gaps from previous iteration
Not applicable — first iteration.

## Deviations from feature.md
- AC2 in `feature.md` states `t2 = {+385 EUR, main: −419.50}` for the inflow main amount, which is sign-inconsistent (an inflow's main amount cannot be negative). Interpreted as a typo and tested against `main: +419.50` (positive). This keeps the spec's intent: cross-currency match within ~0.12% tolerance → Low without a hint, Medium with one.
- Date delta is computed as `|epochDay(a) − epochDay(b)|` rather than `differenceInCalendarDays` to avoid local-timezone drift on ISO-only dates. Same calendar-day semantics, no TZ surprises.

## Assumptions
- Caller pre-computes `amount_in_main` and supplies `account_name` alongside each txn (the heuristic must not call FX or hit the DB per NFR-TS-SEC-01 / `domain modules import zero platform APIs`).
- Transactions with `transfer_id` equal to empty string or whitespace count as "not yet linked" — defensively normalised even though the DB layer should store NULL.

## Open questions
- None blocking. Whether to export `KEYWORDS` as part of the public surface (vs the current `__testing` namespace) is deferred — SRS open question 1 keeps the keyword list private in v1.
