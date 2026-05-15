# Features index

| # | id | slug | name | purpose | deps | ui-needed | priority | covers |
|---|----|------|------|---------|------|-----------|----------|--------|
| 1 | F01 | bulk-apply-primitive | Adapter bulk-apply + paired-row preflight | Add atomic bulk-apply (category/account loop + dedicated sign-flip method) to `TransactionsAdapter`; add a pure preflight helper that classifies selected rows into clean / paired-conflict given a transferStatus map. | — | no | high | FR-07, FR-13, FR-05 (primitive), FR-10 (preflight pure logic), NFR-01, NFR-04, NFR-05 |
| 2 | F02 | bulk-edit-modal | Bulk-edit modal + React form | Obsidian `Modal` hosting a React form with three optional fields (category, account, type), the paired-row summary banner, and the fallback prompt (Unlink-and-apply / Skip). Selection-count summary, cancel, save-disabled when patch empty. | F01 | yes | high | FR-02, FR-03, FR-04, FR-05 (UI), FR-06, FR-10 (UI dialog), FR-11, FR-14, NFR-02, NFR-03, NFR-05 |
| 3 | F03 | bulk-edit-wiring | TxnTable button + FinanceViewBody wiring + logging | Add "Bulk edit" button to the existing bulk-action bar in `TxnTable.tsx`; wire `onBulkEdit` prop through `FinanceViewBody.tsx`; implement the commit path (preflight → optional unlink → adapter apply → refresh → Notice) and structured logging. | F01, F02 | yes | high | FR-01, FR-08, FR-09, FR-10 (end-to-end flow), FR-12 |
