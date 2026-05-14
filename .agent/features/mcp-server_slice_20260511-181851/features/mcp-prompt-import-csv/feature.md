# F15 — MCP prompt `import_csv` + template loader + default categories

## Purpose

Register the single MCP prompt `import_csv` with the SDK so agent hosts can fetch the orchestration prose along with substituted `csv_path` and `categories_block`. Ship the canonical template file at `src/mcp/prompts/importCsv.template.md` (verbatim §9.1 of the SRS) and the 34-entry default picklist at `src/mcp/prompts/categories.default.json`. Covers [`context.md#fr-16`](../../context.md), [`context.md#fr-17`](../../context.md).

## Scope

In scope

- Register prompt `import_csv` on server start.
- Args: `csv_path` (required string) + `categories` (optional string, comma-separated override).
- Template file at `src/mcp/prompts/importCsv.template.md`, byte-for-byte the markdown body from SRS §9.1.
- Loader: read the template once at server start, cache the string in memory; re-read on `restart()` (so dev hot-reload works).
- Default categories: ship `src/mcp/prompts/categories.default.json` containing the 34-entry flat string array from SRS §9.
- Substitution rules (one-pass, no recursion):
  - `{{csv_path}}` → raw arg value (already a vault-relative string).
  - `{{categories_block}}` → bulleted list (markdown `- <item>` lines). Source = `categories` arg split on `,`, trimmed, deduped, preserving input order — or `categories.default.json` if arg empty / absent.
  - Unknown `{{ }}` markers left literal.
- Hooks for F16's `import_get_instructions` to read the same cached body verbatim (with optional appended `state.md` machine block when called with a slug).

Out of scope

- The fallback tool `import_get_instructions` itself (F16 owns it; F15 only exposes the cached body).
- Per-host prompt formatting; SDK substitution is the only render path.

## Acceptance criteria

1. `import_csv` is listed in `prompts/list` with two args: `csv_path` (required), `categories` (optional) (FR-16).
2. Template body returned to the host equals `src/mcp/prompts/importCsv.template.md` after substitution; a unit test asserts byte-equality between the template file on disk and the SRS §9.1 reference (FR-16).
3. `{{csv_path}}` is substituted raw; the test passes `csv_path: "Imports/bank.csv"` and asserts the rendered body contains `Imports/bank.csv` exactly twice (matches the two occurrences in §9.1).
4. `{{categories_block}}` with no `categories` arg renders a bulleted list of all 34 default entries in declared order (FR-16, FR-17).
5. `{{categories_block}}` with `categories: "Groceries, Salary , Salary, Rent"` renders three bullets (`Groceries`, `Salary`, `Rent`) with input order preserved and duplicates dropped (FR-16).
6. Unknown markers like `{{ unrelated }}` are left literal in the rendered output.
7. Default-categories JSON file is exactly the array in SRS §9 — a snapshot test guards against drift (FR-17).
8. Loader cache is invalidated on `server.restart()` — modifying the template file in dev and restarting reflects the change without restarting Obsidian.

## Dependencies

- F02 — prompt registration seam on server start.
- F03, F04 — auth + logging.

## Implementation notes

- Files live under `src/mcp/prompts/` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md):
  - `importCsv.ts` (registration glue + substitution + cache).
  - `importCsv.template.md` (canonical body).
  - `categories.default.json` (verbatim array).
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): use the SDK's prompt-arg substitution; no `String.replace` chains.
- Token syntax: keep substitution **one-pass, no recursion** (SRS §9.2). If the SDK does not accept `{{name}}`, swap the markers in the template file — rendered output must remain byte-identical to SRS §9.1 modulo arg values.
- One-pass substitution: a single regex pass over the cached body; do not re-render the result.

## Open questions

- Does the chosen SDK use `{{name}}` markers or a different syntax (e.g., `${name}`, `{name}`)? If different, the template file must be updated; the **substituted text** must remain byte-identical to the SRS §9.1 body modulo arg values.
- Whether to expose the default categories JSON via an MCP resource for inspection. Default v0: no (resources are out of scope).
