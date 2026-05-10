# Verification — iteration 2

## Check 1 — Coverage forward

No changes to `features-index.md` since iteration 1; coverage table identical to [verification-1.md § Check 1](verification-1.md#check-1--coverage-forward-every-requirement--at-least-one-feature). All 56 FR + 13 NFR covered.

**PASS**

## Check 2 — Coverage backward

No changes; every feature row still has ≥ 1 entry in `covers`.

**PASS**

## Check 3 — Dependency graph

No changes; DAG verified in iteration 1.

**PASS**

## Check 4 — UI docs present

14 / 14 ui-needed=yes features still have a non-empty `ui.md`. No files removed during remediation.

**PASS**

## Check 4a — Storybook coverage

Re-audit after remediation (changes summarised in [remediation-1.md](remediation-1.md)):

| Feature | States                                                                                                                                                                                                                                                                                      | Coverage                                                                                                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| F01     | view:opening, view:open, settings:idle (independent thread)                                                                                                                                                                                                                                 | `view:open ↔ FinanceViewShell.view:open`; `view:opening ↔ FinanceViewShell.view:opening`; `settings:idle ↔ SettingsTabShell.settings:idle`. ✓ |
| F05     | idle, writing, confirm-overwrite, success, error                                                                                                                                                                                                                                            | All five covered across `SampleCsvRow` + `OverwriteConfirmModal`. ✓                                                                           |
| F13     | idle, picking-file, parsing, persisting, importing-fx, error, success, success-with-pending                                                                                                                                                                                                 | All covered. ✓                                                                                                                                |
| F14     | idle, collecting-pairs, fetching, persisting, persisting-partial, pending-flagged, retrying-single, error                                                                                                                                                                                   | `FxBackfillStatusBar` now lists `persisting-partial` and `pending-flagged`; `FxPendingBadge` lists `pending-flagged`. ✓                       |
| F19     | mounted:loading-db, populated, populated:filtering, empty-no-match, empty-no-data                                                                                                                                                                                                           | All five covered. ✓                                                                                                                           |
| F20     | mounted:computing, populated, populated-pending, populated:computing                                                                                                                                                                                                                        | All covered. ✓                                                                                                                                |
| F21     | mounted:computing-series, populated, populated:filter-toggling, populated:computing-series, empty                                                                                                                                                                                           | All covered. ✓                                                                                                                                |
| F22     | mounted:computing-series, populated, populated-with-pending-hint, empty                                                                                                                                                                                                                     | All covered. ✓                                                                                                                                |
| F23     | mounted:computing-rows, populated, populated:resorting, populated:include-deleted, populated:restoring, empty                                                                                                                                                                               | `TxnTable` variants now include `mounted-computing-rows`, `populated:restoring`. ✓                                                            |
| F24     | open:create:idle, open:edit:idle, open:create:editing, open:edit:editing, open:create:dirty, open:edit:dirty, open:create:invalid, open:edit:invalid, open:create:saving, open:edit:saving, open:create:save-error, open:edit:save-error, open:edit:confirm-pair-delete, open:edit:deleting | All states present in variants list (parametrised by mode). ✓                                                                                 |
| F25     | mounted:computing, populated, populated:resorting, populated:computing, empty                                                                                                                                                                                                               | All covered. ✓                                                                                                                                |
| F26     | prompt-open, pair-edit-open, unlinking, pair-saving, pair-edit-error                                                                                                                                                                                                                        | All covered (`unlinking` on `TransferEditPrompt`, others on `TransferPairEditModal`). ✓                                                       |
| F27     | open:listing, open:editing, open:saving, open:add-ob-form, open:saving-ob, confirm-discard                                                                                                                                                                                                  | All covered. ✓                                                                                                                                |
| F28     | loaded, persisting-setting, persisting-currency, backfilling-fx, loaded-with-pending, sweeping                                                                                                                                                                                              | All covered. ✓                                                                                                                                |

**PASS**

## Check 5 — Outline integrity

No outline changes during remediation; all links still resolve.

**PASS**

## Check 6 — Section completeness

`feature.md` files were not modified during remediation. All six required sections still present.

**PASS**

## Check 7 — Implementation notes are links, not restated content

No changes to `feature.md` files. Iteration 1 result holds.

**PASS**

## Check 8 — External link resolution

No new external links added. Iteration 1 result holds.

**PASS**

## Verdict: PASS
