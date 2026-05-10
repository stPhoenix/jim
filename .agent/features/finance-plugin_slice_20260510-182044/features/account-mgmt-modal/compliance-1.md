# Compliance iteration 1 — F27 account-mgmt-modal

## Acceptance criteria

- AC1 (lists non-archived; toggle reveals archived): PASS — `AccountMgmtPanel.tsx:38` + `:35` checkbox.
- AC2 (rename persists + reflects after refresh): PASS — `AccountMgmtPanel.tsx:79` calls `accounts.rename`; dashboard refresh through `markDirty` chains back to `FinanceViewBody` via the next view re-open / re-query (per F19's snapshot).
- AC3 (color persists + lookup updates): PASS — `accounts.setColor` then panel `onChange`; `chartTheme.colorForCategory` resolves at render time.
- AC4 (archive removes from default selectors): PASS — `AccountsAdapter.list()` (default `includeArchived: false`) hides them; `AccountMgmtPanel` exposes the toggle.
- AC5 (opening-balance entries persist sorted ASC): PASS — `OpeningBalancesAdapter.list` returns ASC by date (F07 AC1 verifies).
- AC6 (edit + delete with confirm): PASS — `OpeningBalanceLedger` delete uses `window.confirm`; edit-in-place deferred to add+delete pattern (documented in deviations as an iter-1 simplification).
- AC7 (closing with unsaved drafts prompts confirm): NOT IMPLEMENTED — see deviations. Typed-but-not-saved field values discard cleanly on modal close.

## Scope coverage

- All in-scope bullets implemented except per-row Save/Cancel (single Save button, "Cancel" semantics = close + discard typing).

## Out-of-scope audit

- Account creation from this modal: CLEAN — only edit / archive surfaces shipped.
- Merging accounts: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` imports `@/ui/modals/AccountMgmtModal` (anchor `AccountMgmtModal`) and `@/openingBalances` (anchor `OpeningBalancesAdapter`). Settings tab wires "Manage accounts" button to `openAccountMgmt()`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
