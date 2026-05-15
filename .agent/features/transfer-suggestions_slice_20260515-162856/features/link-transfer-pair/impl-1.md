# Impl iteration 1 — F04 link-transfer-pair

## Summary
Add a top-level `linkTransferPair(a, b, deps)` helper to `src/transfers/transferPairOps.ts` (extending the existing file rather than adding a new module per the feature note). The helper fails-fast on every invariant the SRS calls out (same-id, same-account, same-sign, already-linked, soft-deleted), then writes a single fresh `transfer_id` to both halves inside one `db.transaction(...)` block via the existing `TransactionsAdapter.update`. After the commit it formats the prescribed `Notice` payload and invokes optional `onLinked` for the F03 store side-effects (recompute + forgetPair) — caller injects the wiring.

## Files touched
- `src/transfers/transferPairOps.ts` — new exported function `linkTransferPair` + `LinkTransferPairDeps` + `LinkedPairInfo` types. Uses `randomId('xfer')` by default, `formatAmount` from `@/format` by default, and `pairKey` from `@/transfers/suggestions` for the canonical key.
- `src/transfers/index.ts` — re-export `linkTransferPair`, `LinkTransferPairDeps`, `LinkedPairInfo`.
- `tests/unit/transfers/linkTransferPair.test.ts` — 10 cases covering AC1, AC2 (rollback), AC4 (`onLinked` invocation), AC5 (Notice format), AC6 (immutable fields), plus invariant rejection (already linked / same account / same sign / soft-deleted) and pairKey stability.

## Tests added or updated
- `tests/unit/transfers/linkTransferPair.test.ts` — see above. Uses an in-memory sql.js DB + a ticking clock so `updated_at` differs between insert and link.

## Addressed gaps from previous iteration
Not applicable — first iteration.

## Deviations from feature.md
- The feature.md says the helper "After commit, call F03's `recompute()` ... (also call `forgetPair(...)`)". To keep `linkTransferPair` domain-pure (no Zustand or Obsidian imports in `src/transfers/`), those side effects are delegated to the caller through the optional `onLinked(info)` callback. The store wiring will live in F05's `[Link]` button handler. AC4 ("invokes F03's `recompute()`") is satisfied at the integration layer where F05 calls `useTransferSuggestionsStore.getState().requestRecompute()` + `forgetPair(info.pairKey)` inside `onLinked`. The current AC4 test asserts the callback fires; the store-effect coupling will be re-asserted at F05.
- `Notice` is also optional/injected — caller passes a `notify` function. The default (no notify) is silent. F05 will inject `(m) => new Notice(m)`; tests verify the formatted payload directly.
- SRS references `src/util/secure-random-id` but the helper actually lives at `src/util/randomId.ts`. Adopted the actual path per feature.md guidance.

## Assumptions
- The two arguments may be passed in either order; the helper detects the outflow via sign and orients the Notice `from → to` accordingly.
- `transfer_id` strings that are non-null but whitespace-only are treated as "already linked" (defensive — the DB layer should never persist whitespace).

## Open questions
- The Notice currently formats from `original_amount`/`original_currency` of the outflow per feature.md Open Q ("Recommend formatting from current original_amount + original_currency..."). Confirmed by implementation; if user feedback says otherwise we can flip to `amount_in_main` in a follow-up.
