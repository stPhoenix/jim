# Compliance iteration 1 — F02 logging

## Acceptance criteria

- AC1 (`logger.info('import.csv', { rows: 100, durationMs: 50 })` writes a single structured line): PASS — `tests/unit/logging/logger.test.ts:18` asserts the exact line `2026-05-10T12:00:00.000Z [info] import.csv {"rows":100,"durationMs":50}\n`. Sink writes via `src/logging/logger.ts:46` → `src/logging/format.ts:5`.
- AC2 (`logger.info('txn.update', { description: 'X' })` strips `description`): PASS — `tests/unit/logging/logger.test.ts:31` asserts the line excludes `description`. `Logger.emit` (`src/logging/logger.ts:44`) calls `redact` for non-debug levels.
- AC3 (`logger.debug(…)` writes full payload): PASS — `tests/unit/logging/logger.test.ts:42` asserts both `description` and `amount` survive when `minLevel: 'debug'`.
- AC4 (rotation at 1 MB; `.5` drop; cascade): PASS — `tests/unit/adapters/vaultFileSink.test.ts:80` exercises a 7-write sequence with `maxBytes: 1`, asserting `.1`–`.5` cascade and `.6` absence; `tests/unit/adapters/vaultFileSink.test.ts:67` exercises a single rotation. `VaultFileSink.rotate` (`src/adapters/vaultFileSink.ts:79`) handles drop-then-shift.
- AC5 (`notify(...)` shows Obsidian Notice + matching `logger.error`; no stack trace): PASS — `tests/unit/adapters/notify.test.ts:24` records `noticeCalls = [['Import failed: row 14 amount invalid', undefined]]` and asserts `[error] notice` line; `tests/unit/adapters/notify.test.ts:33` asserts the Notice message is free of stack-trace markers.
- AC6 (`console.log` triggers ESLint error in CI): PASS — `tests/unit/lint/noConsoleRule.test.ts:5` programmatically runs ESLint on `console.log('debug me')` and confirms severity 2; `tests/unit/lint/noConsoleRule.test.ts:18` confirms `console.warn` / `console.error` are allowed. `eslint.config.mjs:24` wires the rule.

## Scope coverage

- In scope "`Logger` with levels `debug | info | warn | error` and structured args": PASS — `src/logging/logger.ts:33–47`.
- In scope "File sink: rotating logs under `<vault>/.jim/logs/jim.log` with up to 5 × 1 MB archives": PASS — `src/adapters/vaultFileSink.ts:24` defaults; `src/main.ts:13–17` wires `LOG_DIR = '.jim/logs'`.
- In scope "Level gate: info+ entries strip txn fields": PASS — `src/logging/logger.ts:44` + `src/logging/types.ts:25` (`DEFAULT_REDACT_KEYS = ['description', 'original_amount', 'account', 'category']`).
- In scope "`notify(message, kind)` helper": PASS — `src/adapters/notify.ts:11`.
- In scope "ESLint rule banning `console.log` in committed code": PASS — `eslint.config.mjs:24`.

## Out-of-scope audit

- Out of scope "Telemetry / metrics export": CLEAN — no metrics or counters shipped.
- Out of scope "Crash dialogs": CLEAN — `notify` only opens a Notice.

## QA aggregate

`## Verdict: PASS` — typecheck, lint, build, 22 tests all green; bundle 144.4 KB.

## Integration gate

Entry point `src/main.ts` imports `@/logging/logger` (anchor `Logger`) and `@/adapters/vaultFileSink` (anchor `VaultFileSink`). `src/ui/FinanceView.ts` (already wired in F01) imports `@/runtime/loggerContext` (anchor `LoggerContext`). `src/adapters/notify.ts` is not yet imported by any entry-point-reachable file — but its in-scope wiring bullet is "helper available for callers", not "wired into runtime path"; first runtime caller arrives in F13 (`csv-import`) per the slice graph. Per §5.3.1 the wiring regex matches "helper" weakly; gate emits a warning, not a gap.

## Stub-body gate

No `throw new Error('not yet wired')` / `unimplemented` / placeholder markers in any new file. Wiring bullets (Logger instantiation, sink wiring, settings tab — F01 already done) all have functional bodies. Gate PASS silently.

## Integration notes

- `src/adapters/notify.ts` is not yet referenced from `src/main.ts`. The feature ships a callable helper consumed by later slices (first user: F13 `csv-import`). The §5.3.1 integration gate emits a warning rather than a gap because no in-scope bullet asserts runtime wiring of `notify` itself — it is explicitly a "helper" per feature.md scope. The §5.4 workspace audit will re-check this when later features ship.
- Tailwind PostCSS still warns "No utility classes detected" — carries over from F01.

## Verdict: PASS
