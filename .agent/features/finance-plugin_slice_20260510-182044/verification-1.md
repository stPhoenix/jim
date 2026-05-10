# Verification — iteration 1

## Check 1 — Coverage forward (every requirement → at least one feature)

Coverage table from [features-index.md](features-index.md):

| Requirement | Features                          |
| ----------- | --------------------------------- |
| FR-01       | F05                               |
| FR-02       | F13                               |
| FR-03       | F04                               |
| FR-04       | F04                               |
| FR-05       | F13                               |
| FR-06       | F14                               |
| FR-07       | F14                               |
| FR-08       | F13                               |
| FR-09       | F13                               |
| FR-10       | F12                               |
| FR-11       | F12                               |
| FR-12       | F12                               |
| FR-13       | F24                               |
| FR-14       | F12, F24                          |
| FR-15       | F17                               |
| FR-16       | F23                               |
| FR-17       | F06                               |
| FR-18       | F06, F27                          |
| FR-19       | F06, F27                          |
| FR-20       | F06, F27                          |
| FR-21       | F07, F27                          |
| FR-22       | F15                               |
| FR-23       | F08                               |
| FR-24       | F09                               |
| FR-25       | F10                               |
| FR-26       | F09                               |
| FR-27       | F28                               |
| FR-28       | F08                               |
| FR-29       | F16                               |
| FR-30       | F16                               |
| FR-31       | F16                               |
| FR-32       | F16                               |
| FR-33       | F16                               |
| FR-34       | F21                               |
| FR-35       | F15                               |
| FR-36       | F25                               |
| FR-37       | F26                               |
| FR-38       | F16                               |
| FR-39       | F11                               |
| FR-40       | F11                               |
| FR-41       | F19, F21                          |
| FR-42       | F19                               |
| FR-43       | F11                               |
| FR-44       | F01                               |
| FR-45       | F19                               |
| FR-46       | F20                               |
| FR-47       | F22                               |
| FR-48       | F18                               |
| FR-49       | F19                               |
| FR-50       | F23                               |
| FR-51       | F23                               |
| FR-52       | F23                               |
| FR-53       | F23                               |
| FR-54       | F23                               |
| FR-55       | F28                               |
| FR-56       | F28                               |
| NFR-01      | F01                               |
| NFR-02      | F19                               |
| NFR-03      | F11                               |
| NFR-04      | F13                               |
| NFR-05      | F03                               |
| NFR-06      | F03                               |
| NFR-07      | F03                               |
| NFR-08      | F03                               |
| NFR-09      | F01                               |
| NFR-10      | F02                               |
| NFR-11      | F08                               |
| NFR-12      | F02                               |
| NFR-13      | F04, F10, F11, F12, F15, F16, F18 |

All 56 FR + 13 NFR requirements covered by at least one feature.

**PASS**

## Check 2 — Coverage backward (every feature → at least one requirement)

Each row in `features-index.md` has a non-empty `covers` column. Spot-checked F01..F28 — every row lists ≥ 1 FR or NFR.

**PASS**

## Check 3 — Dependency graph (DAG, no dangling refs)

Edge list extracted from `features-index.md` (`#:slug → dep`):

```
F02 → F01
F03 → F01, F02
F05 → F01, F04
F06 → F03
F07 → F06
F08 → F02
F09 → F03, F08
F10 → F09
F12 → F03, F06
F13 → F04, F06, F12
F14 → F10, F13
F15 → F07, F10, F12
F16 → F10, F12
F17 → F12
F19 → F01, F11
F20 → F10, F15, F18, F19
F21 → F10, F11, F12, F16, F18, F19
F22 → F10, F12, F16, F18, F19
F23 → F10, F12, F14, F16, F18, F19
F24 → F12, F19
F25 → F16, F19
F26 → F16, F24
F27 → F06, F07
F28 → F01, F05, F10, F14, F19, F27
```

- Layer 0 (no deps): F01, F04, F11, F18.
- All edges point from a higher-numbered row to a lower- or equal-numbered row (verified by inspection).
- Topological sort exists; no cycles.
- All referenced ids (F01..F28) are present in the index.

**PASS**

## Check 4 — UI docs present for every `ui-needed == yes` row

ui-needed=yes features: F01, F05, F13, F14, F19, F20, F21, F22, F23, F24, F25, F26, F27, F28 (14 features).

`find features/*/ui.md` returns exactly the 14 expected paths. None empty (all > 100 lines).

**PASS**

## Check 4a — Storybook coverage

Each `ui.md` has a `## Storybook` section with a non-empty table; every component listed has a story file path and ≥ 1 variant.

State → variant audit per feature:

| Feature | States                                                                                                                                                                                     | Coverage                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F01     | unloaded, loaded:idle, view:opening, view:open, view:closing                                                                                                                               | `view:open ↔ FinanceViewShell.idle`; `view:opening ↔ FinanceViewShell.loading`; **GAP** `unloaded`, `loaded:idle`, `view:closing` are non-rendering lifecycle nodes — no variant maps. |
| F05     | idle, target-check, writing, confirm-overwrite, success, error                                                                                                                             | `target-check` not represented as a variant.                                                                                                                                           |
| F13     | idle, picking-file, parsing, persisting, importing-fx, error, success, success-with-pending                                                                                                | All covered across button + status bar + notice variants.                                                                                                                              |
| F14     | idle, collecting-pairs, fetching, persisting, persisting-partial, pending-flagged, retrying-single, error                                                                                  | **GAP** `persisting-partial`, `pending-flagged` not represented.                                                                                                                       |
| F19     | mounted:loading-db, populated, populated:filtering, empty-no-match, empty-no-data, unmounted                                                                                               | `populated:filtering` covered by FilterBar variant; **GAP** `unmounted` not renderable.                                                                                                |
| F20     | mounted:computing, populated, populated-pending, populated:computing                                                                                                                       | All covered (treating `populated:computing` as same skeleton as `mounted-computing`).                                                                                                  |
| F21     | mounted:computing-series, populated, populated:filter-toggling, populated:computing-series, empty                                                                                          | All covered.                                                                                                                                                                           |
| F22     | mounted:computing-series, populated, populated-with-pending-hint, empty                                                                                                                    | All covered.                                                                                                                                                                           |
| F23     | mounted:computing-rows, populated, populated:resorting, populated:include-deleted, edit-modal-open, populated:restoring, empty                                                             | **GAP** `edit-modal-open` (delegated to F24); `populated:restoring` not represented.                                                                                                   |
| F24     | closed, open:create:idle, open:edit:idle, open:edit:editing, open:edit:dirty, open:edit:invalid, open:edit:saving, open:edit:save-error, open:edit:confirm-pair-delete, open:edit:deleting | `closed` not renderable. Visible states all covered.                                                                                                                                   |
| F25     | mounted:computing, populated, populated:resorting, populated:computing, edit-pair-flow-open, empty                                                                                         | **GAP** `edit-pair-flow-open` delegated to F26 — not in this ui.md's variants.                                                                                                         |
| F26     | closed, prompt-open, pair-edit-open, unlinking, single-edit-open, pair-saving, pair-edit-error                                                                                             | `closed` not renderable; **GAP** `single-edit-open` delegated to F24.                                                                                                                  |
| F27     | closed, open:listing, open:editing, open:saving, open:archiving, open:add-ob-form, open:saving-ob, confirm-discard                                                                         | **GAP** `open:archiving` not represented.                                                                                                                                              |
| F28     | loaded, persisting-setting, persisting-currency, backfilling-fx, loaded-with-pending, account-modal-open, sample-flow, sweeping                                                            | **GAP** `account-modal-open`, `sample-flow` delegated to F27 / F05.                                                                                                                    |

**FAIL** — Multiple state-machine nodes in F01, F05, F14, F19, F23, F25, F26, F27, F28 lack matching Storybook variants. Either the state machines include non-renderable lifecycle / delegation nodes that should be trimmed, or new variants must be added.

## Check 5 — Outline integrity

Every link in `outline.md` resolves to an existing file under the workspace. Verified by `ls features/*/feature.md features/*/ui.md context.md features-index.md` — 28 + 14 + 2 = 44 files all present and matching the outline.

**PASS**

## Check 6 — Section completeness

All 28 `feature.md` files contain the six required sections (`## Purpose`, `## Scope`, `## Acceptance criteria`, `## Dependencies`, `## Implementation notes`, `## Open questions`), each with non-trivial content. Spot-check on F01, F03, F11, F13, F19, F23, F28.

**PASS**

## Check 7 — Implementation notes are links, not restated content

Every `Implementation notes` section uses bullet-list link references with one-sentence annotations. No paragraph in any `Implementation notes` section exceeds 60 words. No restated content from `.agent/architecture/` (does not exist) or `.agent/standards/` — only links.

**PASS**

## Check 8 — External link resolution

External targets used by `Implementation notes` and `Dependencies` sections:

- `../../../../standards/tech-stack.md` — exists.
- `../../../../standards/code-style.md` — exists.
- `../../../../standards/best-practices.md` — exists.
- `../../../../standards/project-structure.md` — exists.
- `../../../../srs/finance-plugin.md` — exists.

All five resolve.

**PASS**

## Verdict: FAIL

## Gaps

1. **Check 4a — F01 ui.md** — state machine includes non-renderable lifecycle nodes (`unloaded`, `loaded:idle`, `view:closing`). Remediation: trim state machine to renderable UI states only; keep `view:opening` and `view:open` plus a "settings tab visible" thread.

2. **Check 4a — F05 ui.md** — `target-check` is a transient guard step. Remediation: drop `target-check` from state machine (it is a momentary check that never renders distinct UI).

3. **Check 4a — F14 ui.md** — `persisting-partial` and `pending-flagged` not represented in any variant. Remediation: add `persisting-partial` and `pending-flagged` variants to `FxBackfillStatusBar.stories.tsx` (and `FxPendingBadge.stories.tsx` for `pending-flagged` if styling differs).

4. **Check 4a — F19 ui.md** — `unmounted` is non-renderable. Remediation: drop `unmounted` from state machine.

5. **Check 4a — F23 ui.md** — `edit-modal-open` is a delegation; `populated:restoring` is transient. Remediation: drop `edit-modal-open` from F23 state machine (delegated to F24); add a `populated:restoring` variant to `TxnTable.stories.tsx`.

6. **Check 4a — F25 ui.md** — `edit-pair-flow-open` is a delegation. Remediation: drop from F25 state machine (delegated to F26).

7. **Check 4a — F26 ui.md** — `single-edit-open` is a delegation; `closed` is non-renderable. Remediation: drop both from F26 state machine.

8. **Check 4a — F27 ui.md** — `open:archiving` not represented. Remediation: either drop `open:archiving` (transient like `open:saving`) or add a variant to `AccountManagementModal.stories.tsx`. Choose drop — `open:archiving` is functionally identical to `open:saving`.

9. **Check 4a — F28 ui.md** — `account-modal-open` and `sample-flow` are delegations. Remediation: drop both from F28 state machine; cross-link to F27 / F05 ui.md instead.

10. **Check 4a — F24 ui.md** — `closed` is non-renderable but harmless (already absent from variants). Remediation: drop `closed` from F24 state machine for consistency with the cleanup above.
