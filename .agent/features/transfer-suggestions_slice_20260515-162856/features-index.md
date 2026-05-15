# Features index

Order is implementation order. Each row is independently implementable once its `deps` are satisfied. `covers` maps to requirement IDs in [context.md](./context.md).

| # | id | slug | name | purpose | deps | ui-needed | priority | covers |
|---|----|------|------|---------|------|-----------|----------|--------|
| 1 | F01 | suggestion-heuristic | Suggestion heuristic core | Pure-logic module that takes txns + FX converter + window and emits `CandidatePair[]` with confidence buckets and description-hint scoring. | — | no | high | FR-TS-02, FR-TS-03, FR-TS-06, FR-TS-07, FR-TS-08, NFR-TS-PERF-01, NFR-TS-CORRECT-01, NFR-TS-TEST-01 |
| 2 | F02 | suggestion-window-setting | Suggestion-window setting | Settings-tab integer input (0..30, default 5) persisted to existing `settings` k/v row under `transfer_suggestion_window_days`. | — | yes | high | FR-TS-19, FR-TS-22 |
| 3 | F03 | suggestion-store | Suggestion store & recompute orchestration | Zustand slice owning derived candidate list + session-skip set; subscribes to txn / settings changes to trigger recompute under perf budget. | F01, F02 | no | high | FR-TS-01, FR-TS-04, FR-TS-05, FR-TS-11, FR-TS-18, FR-TS-20, FR-TS-21, FR-TS-23, NFR-TS-SEC-01 |
| 4 | F04 | link-transfer-pair | Link transfer-pair action | `linkTransferPair(a, b)` helper that writes a fresh UUID `transfer_id` to both rows transactionally via the transactions adapter and emits a `Notice`. | F03 | no | high | FR-TS-09, FR-TS-10 |
| 5 | F05 | suggested-transfers-panel | Suggested-transfers panel UI | Collapsible subsection in the Transfers section: candidate rows with badges, sort, empty state, `[Link]`/`[Skip]` actions; collapse state persisted via `uiPrefsStore`. | F03, F04 | yes | high | FR-TS-12, FR-TS-13, FR-TS-14, FR-TS-15, FR-TS-17, NFR-TS-PERF-02, NFR-TS-UX-01 |
| 6 | F06 | pick-other-alternates | Pick-other alternates panel | `[Pick other]` inline expansion listing other candidate pairs sharing a txn with the focused pair, ranked by confidence + Δdays. | F05 | yes | medium | FR-TS-16 |

## Coverage trace

Every requirement in [context.md](./context.md) appears in at least one `covers` cell above:

- FR-TS-01..FR-TS-23 — covered across F01–F06.
- NFR-TS-PERF-01 → F01.
- NFR-TS-PERF-02 → F05.
- NFR-TS-CORRECT-01 → F01.
- NFR-TS-UX-01 → F05.
- NFR-TS-SEC-01 → F03.
- NFR-TS-TEST-01 → F01.
