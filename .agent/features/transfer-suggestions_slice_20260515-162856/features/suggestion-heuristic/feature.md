# F01 — Suggestion heuristic core

## Purpose

Pure-logic module that, given the current eligible txn set, an FX-converter, accounts, and a window `D`, returns a deterministic `CandidatePair[]` carrying confidence buckets (`High` / `Medium` / `Low`) and the description-hint signals that contributed. Foundation for every later slice; built first so downstream orchestration (F03) and UI (F05/F06) can rely on stable, well-tested heuristics. Backs [FR-TS-02..FR-TS-03](../../context.md#candidate-detection), [FR-TS-06..FR-TS-08](../../context.md#scoring--confidence), [NFR-TS-PERF-01](../../context.md#non-functional-requirements), [NFR-TS-CORRECT-01](../../context.md#non-functional-requirements), and [NFR-TS-TEST-01](../../context.md#non-functional-requirements).

## Scope

In scope:

- New module `src/transfers/suggestions.ts` exporting `suggestTransferPairs(input) → CandidatePair[]`. Pure, no IO, no fetches.
- New module `src/transfers/descriptionHints.ts` — hard-coded keyword list, account-name substring detector, last-4-digit regex detector. Pure helpers.
- Eligibility filter: `deleted_at IS NULL`, empty `transfer_id`, distinct `account_id`, opposite sign on `original_amount`, `|days(a-b)| ≤ D`.
- Hard amount-match check against `amount_in_main` with 1% tolerance.
- Confidence bucketing: `High` / `Medium` / `Low` per [FR-TS-06](../../context.md#scoring--confidence), first-match-wins.
- Pair-key generator `pairKey(a, b) = ${min(a.id, b.id)}|${max(a.id, b.id)}` exported for reuse by F03.
- Algorithmic shape that meets [NFR-TS-PERF-01](../../context.md#non-functional-requirements): O(N log N) via sort-by-`amount_in_main` magnitude + two-pointer / hash-bucket sweep, then date-window filter.
- Vitest suite, ≥90% line coverage on the two modules.

Out of scope:

- Zustand store, recompute triggers, subscriptions — owned by F03.
- Settings persistence — owned by F02.
- UI rendering — owned by F05.
- Link mutation — owned by F04.
- Multi-leg detection — out of scope of the SRS entirely.

## Acceptance criteria

1. Given eligible txns `t1 = {date: 2026-05-08, amount: −500 USD, main: −500, account: A}` and `t2 = {date: 2026-05-08, amount: +500 USD, main: +500, account: B, desc: "thank you payment"}` with `D ≥ 1`, `suggestTransferPairs` returns exactly one pair `(t1, t2)` with bucket `High` (Δdays = 0, amount tolerance = 0, keyword hint matched). Traces to [FR-TS-03](../../context.md#candidate-detection), [FR-TS-06](../../context.md#scoring--confidence), [FR-TS-07](../../context.md#scoring--confidence).
2. Cross-currency: `t1 = {−420 USD, main: −420}` vs `t2 = {+385 EUR, main: −419.50}` on the same day, no description hint — returns one pair with bucket `Medium` if same-currency rule fails (here currencies differ) → falls through to `Low`; if description hint added, `Medium`. Traces to [FR-TS-03](../../context.md#candidate-detection), [FR-TS-06](../../context.md#scoring--confidence).
3. A txn with non-empty `transfer_id` or non-null `deleted_at` is never returned in any pair. Traces to [FR-TS-02](../../context.md#candidate-detection), [NFR-TS-CORRECT-01](../../context.md#non-functional-requirements).
4. Two txns on the same account are never paired. Traces to [FR-TS-03](../../context.md#candidate-detection).
5. Two txns with the same sign are never paired. Traces to [FR-TS-03](../../context.md#candidate-detection).
6. With `D = 0`, the function returns `[]` regardless of input. Traces to [FR-TS-02](../../context.md#candidate-detection).
7. With 10,000 eligible txns containing 100 true pairs, the function completes in ≤ 200 ms on a 2020-class laptop (measured by a Vitest benchmark / perf-asserting test). Traces to [NFR-TS-PERF-01](../../context.md#non-functional-requirements).
8. A txn appearing in multiple candidate pairs is returned in each one (uniqueness is not enforced at this layer). Traces to [FR-TS-08](../../context.md#scoring--confidence).
9. Last-4-digit hint: txn description containing `"to ***1111"` and counterparty `account.name = "Visa 1111"` flags the description hint as set. Traces to [FR-TS-07](../../context.md#scoring--confidence).
10. Account-name substring hint is case-insensitive against the lowercased trimmed description. Traces to [FR-TS-07](../../context.md#scoring--confidence).
11. Line coverage of both modules ≥ 90 % per Vitest report. Traces to [NFR-TS-TEST-01](../../context.md#non-functional-requirements).

## Dependencies

- Depends on: none (foundational slice).
- Consumes types from [src/transactions/types.ts](../../../../../src/transactions/types.ts) (txn shape).
- Consumes types from [src/accounts](../../../../../src/accounts/) (account shape with `name`).
- Will be consumed by [F03 suggestion-store](../suggestion-store/feature.md).
- Context anchors:
  - [Candidate detection](../../context.md#candidate-detection) — FR-TS-02, FR-TS-03.
  - [Scoring & confidence](../../context.md#scoring--confidence) — FR-TS-06, FR-TS-07, FR-TS-08.
  - [Non-functional requirements](../../context.md#non-functional-requirements) — NFR-TS-PERF-01, NFR-TS-CORRECT-01, NFR-TS-TEST-01.

## Implementation notes

- Module placement and naming follow [project-structure.md › src/](../../../../standards/project-structure.md) — new files land under `src/transfers/`.
- TS style (named exports, `as const` unions, `readonly` on public fields, `import type`): [code-style.md › TypeScript](../../../../standards/code-style.md).
- Zod boundary parsing not required here — input is internal domain data, not a boundary: [code-style.md › Zod](../../../../standards/code-style.md).
- Domain modules import zero platform APIs (no `fetch`, no `obsidian`, no `sql.js`): [code-style.md › Imports & Module Boundaries](../../../../standards/code-style.md).
- FX values are passed in pre-converted (`amount_in_main`); no FX calls from this layer per [tech-stack.md › Data Layer](../../../../standards/tech-stack.md) and the [NFR-TS-SEC-01](../../context.md#non-functional-requirements) no-new-network rule.
- Framework-first principle for keyword regexes — assemble once with `RegExp` at module scope, not per-call: [best-practices.md › Core Principles](../../../../standards/best-practices.md).
- Test layout mirrors source under `tests/unit/transfers/`: [project-structure.md › tests/](../../../../standards/project-structure.md).
- Vitest patterns (AAA blocks, no real clock): [code-style.md › Testing](../../../../standards/code-style.md).

## Open questions

- Should the description-hint keyword set be exported for v2 user-editing, or kept private to the module? Defer per SRS [open question 1](../../context.md#open-questions); v1 implements as a private `const`.
- Tolerance constants (`0.01`, `0.005`, `0.001`) — extract as named exported constants for tests, or inline? Recommend exported constants (easier to assert against in unit tests, easier to revisit per [SRS risk row on FX drift](../../context.md#open-questions)).
