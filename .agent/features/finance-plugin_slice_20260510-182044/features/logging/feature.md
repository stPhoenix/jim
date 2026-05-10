# F02 — Logging infrastructure

## Purpose

Provide a single `Logger` module with structured key/value output and file rotation, plus a thin Obsidian `Notice` helper for user-visible errors. All other features log through this. Covers [NFR-10 (no PII above debug)](../../context.md#non-functional-requirements) and [NFR-12 (Notice + structured log; no raw stack traces)](../../context.md#non-functional-requirements).

## Scope

In scope:

- `Logger` with levels `debug | info | warn | error` and structured args (`logger.info('event', { k: v })`).
- File sink: rotating logs under `<vault>/.jim/logs/jim.log` with up to 5 × 1 MB archives.
- Level gate: `info`+ entries strip txn fields (`description`, `original_amount`, `account`, `category`).
- `notify(message, kind)` helper wrapping Obsidian `Notice` plus a matching `logger.error` / `logger.warn` call. Never prints stack traces to UI.
- ESLint rule banning `console.log` in committed code.

Out of scope:

- Telemetry / metrics export.
- Crash dialogs.

## Acceptance criteria

1. `logger.info('import.csv', { rows: 100, durationMs: 50 })` writes a single structured line to `<vault>/.jim/logs/jim.log`.
2. `logger.info('txn.update', { description: 'X' })` does not include `description` in the file output (PII gate).
3. `logger.debug(...)` writes the full payload regardless.
4. After 1 MB the active log rotates to `jim.log.1`; older files shift `.1 → .2 → … → .5`; `.5` is dropped.
5. `notify('Import failed: row 14 amount invalid', 'error')` shows an Obsidian `Notice` and emits a matching `logger.error` line. No stack trace appears in the Notice.
6. `console.log` triggers an ESLint error in CI.

## Dependencies

- [F01 — plugin-foundation](../plugin-foundation/feature.md) for plugin lifecycle binding.

## Implementation notes

- Logger contract per [code-style.md — Logging](../../../../standards/code-style.md#logging) and [code-style.md — Error Handling](../../../../standards/code-style.md#error-handling).
- File IO via Obsidian `Vault` adapter binary APIs as constrained by [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).
- Storage path matches [tech-stack.md — Storage Layout](../../../../standards/tech-stack.md#storage-layout).
- Observable systems guidance per [best-practices.md — Operational Excellence](../../../../standards/best-practices.md#operational-excellence).

## Open questions

- None feature-specific.
