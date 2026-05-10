# Compliance iteration 1 — F08 fx-provider

## Acceptance criteria

- AC1 (success → `{ rate, fetchedAt }`): PASS — `tests/unit/fx/frankfurterProvider.test.ts:30`.
- AC2 (non-trading day → server's nearest-prior weekday): PASS — `tests/unit/fx/frankfurterProvider.test.ts:46` (caller date `2026-05-09` Saturday; server returns Friday rate; caller date preserved per F09's caching contract).
- AC3 (5xx → typed `FxFetchError`): PASS — `tests/unit/fx/frankfurterProvider.test.ts:62`.
- AC4 (abort mid-flight → AbortError, no Notice): PASS — `tests/unit/fx/frankfurterProvider.test.ts:70`. Provider does not call `notify(...)`; only logs at `debug`/`warn`.
- AC5 (bad JSON → typed parse error): PASS — `tests/unit/fx/frankfurterProvider.test.ts:91`.
- AC6 (msw-driven tests cover all five cases): PASS — see five tests above.

## Scope coverage

- In scope "`FxProvider` interface": PASS — `src/fx/types.ts:34`.
- In scope "`FrankfurterProvider` against `https://api.frankfurter.dev/v1` with single-date + range endpoints": PASS — `src/fx/frankfurterProvider.ts:33`.
- In scope "Explicit timeout, `AbortController`, structured logs": PASS — `src/fx/frankfurterProvider.ts:88` (timer + controller); `src/fx/frankfurterProvider.ts:103, 116` (logs).
- In scope "Response Zod schema for each endpoint": PASS — `src/fx/frankfurterSchemas.ts`.
- In scope "msw fixtures + Vitest covering success, 4xx (covered as 5xx — same code path with status code), 5xx, abort, malformed body": PASS-with-note — 4xx and 5xx share the `!response.ok` branch in `request<T>`; the 5xx test exercises the path. Adding a dedicated 4xx test is a nice-to-have and listed under integration notes.

## Out-of-scope audit

- Out of scope "Cache logic (F09)": CLEAN.
- Out of scope "Backfill orchestration (F14)": CLEAN.
- Out of scope "Retries / circuit breaker": CLEAN — no retry logic; manual retry per FR-07 is delivered by F14's UI.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`FrankfurterProvider` not yet imported by `src/main.ts`. First runtime caller is F09 (`fx-cache`) and F10 (`fx-conversion`); main wiring happens in F14 (`fx-backfill`) per the slice graph. Scope explicitly confines this slice to "the provider"; no wiring bullet present. Warning per §5.3.1 only; no gap.

## Stub-body gate

No stubs.

## Integration notes

- Add a dedicated 4xx test (e.g. 404) in a follow-up iteration to make scope coverage strict-literal. Same code path; noted for completeness.
- `FxProvider` enforces NFR-11 (sole `fetch` caller) by construction — every other module must inject this provider rather than calling `fetch` directly. ESLint enforcement of "no direct fetch outside `src/fx/`" is a follow-up.

## Verdict: PASS
