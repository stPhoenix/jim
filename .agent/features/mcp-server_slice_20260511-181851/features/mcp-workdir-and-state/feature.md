# F05 — Workdir layout + `state.md` jim-state block I/O

## Purpose

Centralize all workdir filesystem mechanics: slug generation, vault-relative path resolution with traversal guard, idempotent `mkdir` with suffix retry, atomic structured-file writes, and parse/write of the fenced ` ```jim-state ` machine block in `state.md`. Every import tool (`import_create_workdir`, `*_write_mapping`, `*_write_classifications`, `*_dry_run`, `*_commit`, `*_get_state`) reads through this module. Covers [`context.md#fr-09`](../../context.md), [`context.md#fr-14`](../../context.md), [`context.md#fr-18`](../../context.md), [`context.md#nfr-07`](../../context.md), [`context.md#nfr-08`](../../context.md), [`context.md#nfr-09`](../../context.md).

## Scope

In scope

- `src/mcp/workdir.ts` exposing:
  - `resolveVaultPath(rel: string): { abs: string; vaultRel: string }` with traversal guard; throws `path-out-of-vault` on escape.
  - `slugFor(csvBasename: string, now: Date): string` → `<csv-basename-kebab>-<yyyy-mm-dd-HHMMSS>`.
  - `createWorkdir(slug, vaultRelCsvPath): { absWorkdir, vaultRelWorkdir }` — `mkdir -p`, idempotent on collision (`-2`, `-3`, …); seed `state.md` (`init`).
  - `writeStructured(absWorkdir, filename, bytes | object)` atomic helper (temp file + rename, `fsync`).
  - `readState(slug): ImportState` parses fenced `jim-state` block (validated by Zod).
  - `writeState(slug, partial: Partial<ImportState>)` re-emits the fenced block (preserving free-text trailer) and bumps `updatedAt`.
  - `workdirRoot(): string` → `<vault>/.jim/imports/`.
- `ImportState` Zod schema with all fields from [`context.md`](../../context.md) §Glossary + FR-14: `jimApiVersion`, `slug`, `csvPath`, `workdir`, `phase` (literal union), `classifyCursor?`, `lastError?`, `startedAt`, `updatedAt`.
- Append-only helper `appendClassifications(slug, items)` reused by F11 — durable append with `fsync`-or-equivalent before ack.

Out of scope

- Tool-level orchestration (lives in each tool feature).
- Markdown-trailer authoring conventions (`plan.md`, `decisions.md` are agent-owned per FR-18; Jim does not write them).

## Acceptance criteria

1. `resolveVaultPath` rejects every path that resolves outside vault root after normalisation (`../`, symlink, absolute escape) with `path-out-of-vault` (FR-09, NFR-07). Test set includes `..`, `../..`, `/etc/passwd`, `vault/../escape`, `./safe`, `safe/sub`.
2. `slugFor("Bank Export.csv", new Date('2026-05-11T18:30:42'))` produces `bank-export-2026-05-11-183042` deterministically — unit test asserts.
3. `createWorkdir` is idempotent on slug collision: a second call within the same second returns a workdir with `-2` (then `-3`) suffix instead of throwing (FR-09).
4. `writeStructured` writes via temp file + atomic rename + `fsync` (or platform equivalent) and is observable by a test using a fake VFS that records call order: `write(temp) → fsync(temp) → rename(temp → final)` (NFR-08, NFR-09).
5. `readState` validates the fenced `jim-state` block with Zod; malformed YAML / missing required fields → typed error suitable for `-32012 workdir-missing` callers and `-32602 invalid-input` consumers; the free-text trailer outside the fence is preserved by `writeState` (FR-14, FR-18).
6. `writeState` bumps `updatedAt` to ISO `now` on every call (FR-10 acceptance for downstream tools).
7. All paths returned by the module are absolute or vault-relative — never mixed in the same field (NFR-07).

## Dependencies

- F03 — `mcpError` envelope (`path-out-of-vault`, `workdir-missing`, `invalid-input`).
- Existing vault-IO adapter in [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) (`src/adapters/`) — re-use it; do not call `app.vault.adapter` from here directly.
- Zod schema location: `src/mcp/schemas.ts` per project structure.

## Implementation notes

- Strict `app.vault.adapter` discipline: see [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Obsidian-Plugin-Patterns ("never touch `app.vault.adapter` directly outside the `FinanceDb` / file-IO module") — go through the existing `src/adapters/` IO helper.
- date-fns ISO formatting per [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) Data Layer (Dates row).
- Zod usage rules from [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Zod section: one schema per boundary, `z.infer` the TS type.
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): use date-fns + Zod + the existing IO helper; no hand-rolled date math or JSON parsing.

## Open questions

- Is the fenced block parsed as YAML, JSON-in-fences, or key/value? SRS calls it "YAML-ish". Default: minimal YAML subset (line-per-key `name: value`, no nested structures except `classifyCursor` rendered as `row: <n> / total: <n>` shorthand). Confirm before implementation.
- `fsync` equivalent on the Obsidian vault adapter — adapter currently lacks an explicit `fsync` API; default falls back to write-then-read-back validation. Confirm during implementation.
