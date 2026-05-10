# Impl iteration 1 — F02 logging

## Summary

Built the `Logger` (pure, sink-agnostic, level-gated, PII-redacting) plus a `VaultFileSink` rotating-file backend (1 MB × 5 archives) and a `notify` helper wrapping Obsidian `Notice` so user-visible errors always emit a paired structured log entry. ESLint's `no-console` rule is now `error` (allowing only `console.warn` / `console.error`). `JimPlugin.onload` instantiates a single logger writing to `<vault>/.jim/logs/jim.log`; the instance flows into `FinanceView` via constructor and into the React tree via `LoggerContext`.

## Files touched

- `src/logging/types.ts` — `LogLevel`, `LEVEL_RANK`, `LogPayload`, `LogSink`, `LogEntry`, `DEFAULT_REDACT_KEYS`.
- `src/logging/redact.ts` — pure shallow-strip of redact keys; returns the original ref when nothing is stripped.
- `src/logging/format.ts` — `formatLine(entry)` → `"<ISO ts> [<level>] <event> <json?>\n"`.
- `src/logging/logger.ts` — `Logger` class; level gate; debug bypasses redaction; sink errors routed to `onSinkError` (never thrown).
- `src/logging/index.ts` — public re-exports for the logging boundary.
- `src/adapters/vaultFileSink.ts` — `FileAdapterLike` interface (decoupled from Obsidian's `DataAdapter` for testability); FIFO promise-chain queue; rotates `jim.log → .1 → … → .5`, drops `.5`.
- `src/adapters/notify.ts` — `notify(message, kind, { logger, timeoutMs?, event? })`; passes `message` only to `Notice` (no stack traces leak to UI).
- `src/runtime/loggerContext.ts` — React `LoggerContext` + `useLogger()` hook for view-side consumption.
- `src/main.ts` — instantiates `VaultFileSink` + `Logger` in `onload`, passes logger to `FinanceView`, logs `plugin.loaded` / `plugin.unloaded`.
- `src/ui/FinanceView.ts` — accepts `logger` constructor arg; provides `LoggerContext` to React tree; logs `view.opened` / `view.closed` at debug.
- `eslint.config.mjs` — `no-console` flipped from `warn` to `error`; tests get an override loosening `no-restricted-imports` and `no-explicit-any`; `no-restricted-imports` `obsidian` pattern simplified (no `importNames`) so it actually blocks named imports outside `src/main.ts` / `src/ui/**` / `src/adapters/**`.
- `vitest.config.ts` — alias `obsidian` → `tests/mocks/obsidian.ts` (the npm `obsidian` package is types-only, so vitest's runtime resolver needs a stub).

## Tests added or updated

- `tests/mocks/obsidian.ts` — `Notice` stub recording `(message, timeout)` calls; `resetNoticeCalls()` helper.
- `tests/unit/logging/redact.test.ts` — undefined input pass-through; identity when nothing stripped; multi-key strip; partial-list strip.
- `tests/unit/logging/format.test.ts` — payload formatted as JSON; missing/empty payload omits the JSON chunk.
- `tests/unit/logging/logger.test.ts` — covers AC1 (single structured `import.csv` line), AC2 (PII strip at info), AC3 (debug full payload), level-gate drop below `minLevel`, sink-error routed to `onSinkError`.
- `tests/unit/adapters/vaultFileSink.test.ts` — directory creation + initial write (AC1), serialised concurrent writes, single rotation at threshold, AC4 cascade across `.1 … .5` with `.5` drop.
- `tests/unit/adapters/notify.test.ts` — covers AC5 (Notice + matching `logger.error`, no stack-trace text); warn/info routing; optional `timeoutMs` pass-through.
- `tests/unit/lint/noConsoleRule.test.ts` — covers AC6 (programmatic ESLint run reports `console.log` as severity 2; allows `console.warn` / `console.error`).

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- **`FileAdapterLike` interface, not raw Obsidian `DataAdapter`** — keeps `VaultFileSink` testable without spinning up an Obsidian app instance. Obsidian's `DataAdapter` is structurally compatible with the subset we use. Justified by [code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md#imports--module-boundaries) layering rule.
- **PII redact keys defaulted to the four bullets in feature.md** (`description`, `original_amount`, `account`, `category`); the constructor accepts an override so later features can extend the list (e.g. `note`, `amount`) without churn.

## Assumptions

- Obsidian's `vault.adapter` provides `exists`, `mkdir`, `read`, `write`, `append`, `remove`, `rename`, `stat` with the semantics our `FileAdapterLike` assumes. (Documented in the official typings; not exercised live in F02.)
- Concurrent writes from a single Logger are infrequent enough that the simple FIFO promise-chain is sufficient. If contention shows up later, the queue moves to a dedicated module per [code-style.md — Async & Concurrency](../../../../standards/code-style.md#async--concurrency).

## Open questions

None.
