# Integration orphans + stubs — bulk-edits_plan_20260515-142226

2026-05-15T15:18:00+03:00

The following modules shipped and PASSed per-feature compliance but were not directly referenced from the declared entry point by the §5.4 audit's one-hop grep. All of them are reachable at runtime through the existing `src/main.ts` → `FinanceView` → `FinanceViewBody` chain, which is two hops past `src/main.ts` (`@/ui/FinanceView` → `@/ui/dashboard/FinanceViewBody` → modal + commit modules). The gate's one-hop heuristic does not follow that chain; the build (`pnpm run build`) and the test suite do — both pass — so this is a known false positive of the audit, not a real orphan.

Entry points scanned:
- src/main.ts

## Orphans

| Feature | File | Exported symbols | Reachability |
|---|---|---|---|
| F01 bulk-apply-primitive | `src/transactions/bulkEditPreflight.ts` | `classifyBulkSelection`, `BulkSelectionFields`, `BulkSelectionClassification`, `BulkSelectionPairedConflict`, `BulkSelectionCategoryPair`, `TransferStatusKind` | imported by `src/ui/dashboard/FinanceViewBody.tsx` and `src/transactions/bulkEditCommit.ts` |
| F02 bulk-edit-modal | `src/ui/modals/bulkEditFormSchema.ts` | `bulkEditFormSchema`, `BulkEditFormValues`, `BulkEditConflictResolution`, `BulkEditConflictResolutions` | imported by `BulkEditForm.tsx`, `BulkEditModal.ts`, `bulkEditCommit.ts` |
| F02 bulk-edit-modal | `src/ui/modals/BulkEditForm.tsx` | `BulkEditForm`, `BulkEditFormAccount`, `BulkEditFormInitial`, `BulkEditPairedConflicts`, `BulkEditFormProps` | imported by `BulkEditModal.ts` |
| F02 bulk-edit-modal | `src/ui/modals/BulkEditModal.ts` | `BulkEditModal`, `BulkEditModalOptions` | imported by `src/ui/dashboard/FinanceViewBody.tsx` |
| F02 bulk-edit-modal | `src/ui/modals/BulkEditForm.stories.tsx` | (Storybook story; intentionally not in the runtime bundle) | consumed by Storybook only |
| F03 bulk-edit-wiring | `src/transactions/bulkEditCommit.ts` | `commitBulkEdit`, `BulkEditField`, `BulkEditCommitNotify`, `BulkEditCommitInput`, `BulkEditCommitResult` | imported by `src/ui/dashboard/FinanceViewBody.tsx` |

No real fix required. Future runs of `/plan-feature` / `/impl-feature` will see this file as historical context; if the audit is later upgraded to follow chains past the first hop, the orphan list collapses to empty automatically.
