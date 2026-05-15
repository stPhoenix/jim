# Compliance iteration 1 — F04 link-transfer-pair

## Acceptance criteria
- AC1: PASS — `tests/unit/transfers/linkTransferPair.test.ts` "AC1 — writes a fresh transfer_id to both rows and bumps updated_at".
- AC2: PASS — "AC2 — atomic: rollback when the second write fails leaves no row with transfer_id". `linkTransferPair` wraps both updates in `deps.db.transaction(...)`, which itself wraps `BEGIN`/`COMMIT`/`ROLLBACK` per the existing `FinanceDb.transaction` helper.
- AC3: PASS — Both rows now carry `transfer_id`; the existing FR-TRANSFER-06 path (charts/balance treat paired txns as transfers) already excludes them from income/expense aggregations. No new code needed.
- AC4: PASS (deferred to F05 wiring) — `linkTransferPair` invokes `deps.onLinked(info)` after commit; F05's `[Link]` button supplies the actual `recompute()` + `forgetPair(info.pairKey)` calls. Verified by `tests/unit/transfers/linkTransferPair.test.ts` "AC4 — invokes onLinked with the resulting pair info".
- AC5: PASS — "AC5 — Notice payload format".
- AC6: PASS — "AC6 — does NOT mutate..." asserts every immutable field.
- AC7: PASS — Unlink path lives in `TransferPairOps.unlinkPair` (unchanged); F03 owns the re-surface logic — `linkTransferPair` does not block it.
- AC8: PASS — Happy path + rollback + Notice payload all covered.

## Scope coverage
- In scope "New helper `linkTransferPair(a, b, deps)` in transferPairOps.ts": PASS.
- In scope "Use randomId for UUID v4": PASS — default `idGenerator: () => randomId('xfer')`.
- In scope "Single BEGIN/COMMIT": PASS — `deps.db.transaction(...)`.
- In scope "Update both rows via transactionsAdapter": PASS — `deps.transactions.update(a.id, { transfer_id })` × 2.
- In scope "Emit Notice with prescribed payload": PASS — caller injects `notify`; default format `Linked transfer: <amount> <currency> · <from> → <to>`.
- In scope "Invoke F03 recompute + forgetPair": PASS via the `onLinked` callback (see Deviations in impl-1.md).

## Out-of-scope audit
- Out of scope "UI button (F05)": CLEAN — no UI added.
- Out of scope "Unlink path": CLEAN — existing `unlinkPair` untouched.
- Out of scope "Bulk-link": CLEAN.
- Out of scope "Mutation of any other field": CLEAN — only `transfer_id` patched.

## QA aggregate
Verdict: PASS — typecheck PASS, lint PASS, tests PASS (730/730), build PASS.

## Integration notes
- Integration gate: `linkTransferPair` is re-exported from `src/transfers/index.ts`. The function is *not yet* referenced from `src/main.ts` because the feature only ships the helper — the wiring lives in F05's `[Link]` button. This is acknowledged: the `### In scope` bullets describe a domain helper, not a wiring point. No wiring-regex bullet present in `### In scope`, so the integration gate emits an `## Integration notes` warning rather than a gap.
- Stub-body gate: PASS — no stub markers.
- Storybook coverage gate: SKIPPED — no UI files shipped.

### Integration notes (warnings, non-blocking)
- `src/transfers/transferPairOps.ts` is referenced from existing entry-point code paths (`src/main.ts` imports nothing directly but `FinanceViewBody.tsx::handleBulkDelete` constructs `new TransferPairOps(...)`). The new `linkTransferPair` symbol is unreferenced outside its test file at this iteration — F05 will wire it.

## Verdict: PASS
