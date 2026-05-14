# Context — Jim MCP Server

Source: [`.agent/srs/mcp-server.md`](../../srs/mcp-server.md).

## Scope

- Local, in-process **MCP server** inside the Jim Obsidian plugin, exposing Jim domain ops to any MCP host (Leo, Claude Desktop, Cursor, custom agents).
- v0 capability: **CSV import driven by an agent** — inspect CSV, author mapping, classify per row, dry-run validate / dedup / FX check, commit through existing `src/import/` pipeline.
- Transport: MCP over HTTP+SSE via `@modelcontextprotocol/sdk`, bound to `127.0.0.1`, random port in `[20000, 40000)`, opt-in.
- Auth: UUIDv4 bearer token, required on every HTTP request (incl. SSE handshake), settings-driven rotation.
- Settings UI section "MCP server" with enable toggle, status, port, masked token + copy/regenerate, config snippet.
- Tools (10): `vault_info`, `csv_inspect`, `categories_existing`, `import_create_workdir`, `import_write_mapping`, `import_write_classifications`, `import_dry_run`, `import_commit`, `import_get_state`, `import_get_instructions`.
- One MCP prompt: `import_csv` with `csv_path` (required) + `categories` (optional) args; canonical body lives at `src/mcp/prompts/importCsv.template.md`; default category picklist at `src/mcp/prompts/categories.default.json`.
- Workdir layout under `<vault>/.jim/imports/<slug>/`: `plan.md`, `state.md` (fenced `jim-state` block), `decisions.md`, `profile.json`, `mapping.json`, `classifications.jsonl`, `dryrun-report.json`, `result.json`, `errors.jsonl`.
- Structured error model with MCP JSON-RPC error codes (`-32001`, `-32602`, `-32010..-32020`).
- Logging via existing `src/logging/` sink (`mcp.*` events).
- Smoke fixture under `tests/fixtures/mcp-import/` driving an end-to-end golden-path integration test.
- Versioning: `apiVersion` `1.0` returned by `vault_info`; per-tool `_meta.since`.

## Out of scope

- v0 explicitly excludes: transactions/accounts/balance/cashflow/FX/settings read or write tools, multi-vault discovery, MCP resources, OAuth, remote (non-localhost) transport.
- No automatic workdir purge (deferred to v1).
- No automatic token rotation / expiry (manual only).
- No rate limiting in v0.
- No CORS handling beyond explicit `Access-Control-Allow-Origin: null`.
- No host-specific extension points — the server speaks plain MCP.

## Actors

- **MCP host** — agent harness (Leo, Claude Desktop, Cursor, custom) calling MCP tools/prompts.
- **Jim plugin (Obsidian)** — owns settings, lifecycle, file system access, `FinanceDb`, `src/import/` pipeline, logging.
- **Jim user** — toggles MCP server, copies config snippet, may regenerate token, approves/denies confirmation-gated `import_commit`.
- **External: Frankfurter FX provider** — reached by `import_dry_run` (reachability probe only) and `import_commit` (writes missing rates to `fx_rates`).
- **Vault filesystem** — read CSV, read/write workdir artefacts, persist SQLite blob.

## Functional requirements

- **FR-01** Server lifecycle is opt-in: stays stopped unless `mcp.enabled === true`. On enable, generate token + port if unset; start async (no `onload` block); log `mcp.server.start { port }`. On disable, stop server, retain token + port. On `onunload`, drain in-flight ≤5 s, close SSE, log `mcp.server.stop`.
- **FR-02** Port selection: random in `[20000, 40000)` at first enable, persisted in plugin settings (`mcp.port`). User-override in settings tab. On port in use, retry next 3 ports; persistent failure surfaces `Notice` "Jim MCP port unavailable; configure manually in settings." and server stays down.
- **FR-03** Auth tokens: UUIDv4 generated at first enable, stored in `mcp.token`. Required as `Authorization: Bearer <token>` on every HTTP request including SSE handshake. Missing/wrong → HTTP 401 + JSON-RPC error `-32001 auth-required`. Regenerate button rotates the token and restarts the server with `Notice` reminding the user to update host config.
- **FR-04** Transport: MCP over HTTP+SSE via `@modelcontextprotocol/sdk` server class, bound to `127.0.0.1` only. Server root at `/mcp`, SSE at `/mcp/sse`, tool calls at `/mcp/messages` (SDK defaults — do not invent paths). One server per plugin instance = one per vault.
- **FR-05** Settings UI: section "MCP server" with — toggle (Enable server, default off), read-only Status (`running on port <n>` / `stopped` / `error: <msg>`), Port input (empty = random), Token (masked + Show + Copy + Regenerate), Config snippet `<pre>` rendered with current port/token, only shown when enabled.
- **FR-06** Tool `vault_info` — input none, output `{ vaultName, vaultPath, jimVersion, apiVersion }`; returns live vault name + absolute root + Jim plugin version + `apiVersion: "1.0"`; never errors.
- **FR-07** Tool `csv_inspect` — input `{ vaultRelCsvPath, slug? }`, output `CsvProfile`. Path resolved against vault root; rejects out-of-vault paths with `-32016 path-out-of-vault`. Profile is deterministic for a given file (same inputs → byte-equal `profile.json`). `dateFormatCandidates` non-empty when any column has ≥80% values matching a known format. When `slug` provided, writes `profile.json` atomically (temp file + rename) into workdir.
- **FR-08** Tool `categories_existing` — input none, output `{ categories: string[] }`. Returns `DISTINCT category` set from `transactions`, sorted lexicographically, with `Uncategorized` filtered only if empty-string-equivalent in DB.
- **FR-09** Tool `import_create_workdir` — input `{ vaultRelCsvPath }`, output `{ slug, absWorkdir, vaultRelWorkdir }`. Slug `<csv-basename-kebab>-<yyyy-mm-dd-HHMMSS>` is unique per call; mkdir idempotent on collision (retry with suffix); seeds `state.md` (phase `init`, all required fields). Rejects out-of-vault paths with `-32016`.
- **FR-10** Tool `import_write_mapping` — input `{ slug, mapping: ImportMapping }`, output `{ ok: true }` or structured error. Zod-validates `ImportMapping`; rejects with `-32011 mapping-invalid` listing offending field; overwrites prior `mapping.json` (last-write-wins); updates `state.md updatedAt`.
- **FR-11** Tool `import_write_classifications` — input `{ slug, items: Classification[], allowedCategories?: string[] }`, output `{ ok: true, written, totalRecorded }`. Rejects whole batch on any `unknown-category` (`-32017`) with offending `rowIndex` list. Upserts by `rowIndex` (last-wins). Durable append (`fsync` or equivalent before ack). Every `item.category` must be in `allowedCategories ∪ categories_existing()`.
- **FR-12** Tool `import_dry_run` — input `{ slug }`, output `DryRunReport`. Reads workdir, applies mapping, validates against `csvRowSchema`, dedup-checks via `computeTxnId`. FX: probes Frankfurter reachability + reports missing `(date, currency)` pairs but **never writes** to `fx_rates`. Writes `dryrun-report.json`. Fails fast with `-32012 workdir-missing` or `-32011 mapping-invalid` when prerequisites absent. Stable JSON shape regardless of CSV size.
- **FR-13** Tool `import_commit` — input `{ slug }`, output `ImportResult`. **Confirmation-gated** (`Confirmation: yes` in MCP catalog). Runs `src/import/` pipeline through `FinanceDb` inside one SQL transaction. Writes missing FX rates during the import; on partial FX failure proceeds and flags `fxBackfillStatus: 'partial' | 'failed'`. Writes `result.json`. Emits `mcp.import.commit` log event with counts. Serialized: ≤1 in-flight commit per server; same-slug overlap rejects `-32013`; different-slug overlap queues.
- **FR-14** Tool `import_get_state` — input `{ slug }`, output `ImportState`. Parses fenced `jim-state` block in `state.md`. Missing slug → `-32012 workdir-missing`.
- **FR-15** Tool `import_get_instructions` — input `{ slug? }`, output `{ instructions: string }`. Returns prompt body verbatim from `src/mcp/prompts/importCsv.template.md` (same source-of-truth as the `import_csv` MCP prompt). When `slug` provided, appended block contains the current `state.md` machine block so an agent can resume mid-flow.
- **FR-16** MCP prompt `import_csv` — args `csv_path` (required string, vault-relative) + `categories` (optional comma-separated override). Prompt body loaded from `src/mcp/prompts/importCsv.template.md` at server startup, cached; SDK does arg substitution (`{{csv_path}}`, `{{categories_block}}`). `{{categories_block}}` becomes bulleted list of default picklist (`categories.default.json`) when arg absent, or bulleted list of trimmed/deduped/in-order tokens when arg present. Unknown `{{ }}` markers left literal.
- **FR-17** Default allowed categories: shipped at `src/mcp/prompts/categories.default.json`, the 34-entry flat JSON string array verbatim in §9 of SRS, embedded into rendered prompt unless `categories` arg overrides.
- **FR-18** Workdir layout under `<vault>/.jim/imports/<slug>/`: structured files (`profile.json`, `mapping.json`, `classifications.jsonl`, `dryrun-report.json`, `result.json`, `errors.jsonl`) owned by Jim. Markdown files (`plan.md`, `state.md`, `decisions.md`) owned by the agent via host's Write tool. `state.md` uses fenced ` ```jim-state ` block parseable by `import_get_state`.
- **FR-19** Error model: every tool error is MCP JSON-RPC error with structured `data: { reason, hint?, details? }`. Codes — `-32001` auth-required, `-32602` invalid-input (Zod, path+expected), `-32010` csv-parse-failed, `-32011` mapping-invalid, `-32012` workdir-missing, `-32013` phase-mismatch, `-32014` db-flush-failed, `-32016` path-out-of-vault, `-32017` unknown-category, `-32020` fx-unavailable. User-facing `Notice` only when Jim is actor; tool errors stay on wire.
- **FR-20** Logging events via existing `src/logging/`: `mcp.server.start { port }`, `mcp.server.stop`, `mcp.auth.fail { remote }`, `mcp.tool.invoke.start { tool, slug? }`, `mcp.tool.invoke.ok { tool, durationMs }`, `mcp.tool.invoke.error { tool, code, reason }`, `mcp.import.commit { slug, inserted, skipped, failed, durationMs }`. No request bodies above debug (CSV contents user-private).
- **FR-21** Versioning: `vault_info.apiVersion` is `<major>.<minor>` string, v0 ships `1.0`. Each tool's `_meta` carries `{ since: "1.0", deprecatedSince?: string }`. Breaking change bumps major + keeps old tool name routed for ≥1 minor. Schema additions are minor bumps.
- **FR-22** Smoke fixture at `tests/fixtures/mcp-import/` (sample CSV ~20 rows, two currencies, one duplicate, one transfer pair) + `expected/` golden files. Integration test boots in-memory `FinanceDb`, starts MCP server on ephemeral port, drives the tools in canonical sequence, asserts byte-equality (modulo timestamps) against `expected/*`. Failing this test gates release.
- **FR-23** Concurrency: `FinanceDb` mid-flush — MCP tool calls awaiting writes wait for the flush then proceed (single DB handle, no race). Two `import_commit` calls overlap — serialized at MCP tool layer (single in-flight commit per server); same-slug rejects `-32013`; different-slug queues.
- **FR-24** Public plugin API surface exposed to settings tab: `this.mcp = { port, token, status }` only. No business-logic surface exported.

## Non-functional requirements

- **NFR-01** Bundle budget: `@modelcontextprotocol/sdk` server lazy-imported inside `mcp/server.ts` start function (not at top of `main.ts`). If initial-bundle delta > 100 KB vs 1 MB budget, gate behind dynamic import on first MCP-enabled load.
- **NFR-02** Server startup target: < 200 ms post `onload`.
- **NFR-03** `csv_inspect` profile on 10k-row CSV: < 1 s.
- **NFR-04** `import_dry_run` on 10k rows: < 2 s (mostly Zod + dedup hashing).
- **NFR-05** `import_commit` on 10k rows: < 5 s excluding FX backfill.
- **NFR-06** Bind to `127.0.0.1` only — no external interface. `Access-Control-Allow-Origin: null` explicit. No rate limiting in v0 (add if abuse observed).
- **NFR-07** Path-traversal guard on every `vaultRelCsvPath` / workdir path — must resolve under vault root; escape → `-32016`.
- **NFR-08** Deterministic outputs: `csv_inspect` byte-equal `profile.json` for identical inputs; `DryRunReport` stable shape regardless of size.
- **NFR-09** Durability: `import_write_classifications` `fsync` (or equivalent) before ack; structured-file writes atomic (temp + rename).
- **NFR-10** Logging redaction: no CSV row content above `debug` level; no token logged at any level.
- **NFR-11** Auth applies to **every** request including SSE handshake.

## Constraints

- TypeScript 5 strict, React 18, Obsidian plugin runtime (Electron renderer), `isDesktopOnly: true`, `minAppVersion` 1.5.0.
- Bundler esbuild, single `main.js` output, target bundle < 1.0 MB minified.
- Storage source-of-truth: `sql.js` blob at `<vault>/.jim/finance/db.sqlite`.
- Reuse existing `src/import/` pipeline, `FinanceDb`, `src/csv/` Zod row schema, `src/logging/` sink, `src/fx/` Frankfurter provider, `computeTxnId` hashing.
- `@modelcontextprotocol/sdk` is the chosen MCP server library (new dependency).
- No OAuth, no remote transport, no host-specific extension points (v0).
- Hot-swappable tool implementation in dev (esbuild watch); server never restarts on settings change other than token/port.
- See [`.agent/standards/tech-stack.md`](../../standards/tech-stack.md), [`.agent/standards/code-style.md`](../../standards/code-style.md), [`.agent/standards/best-practices.md`](../../standards/best-practices.md), [`.agent/standards/project-structure.md`](../../standards/project-structure.md).

## Glossary

- **MCP host** — agent harness consuming Jim's server (Leo, Claude Desktop, Cursor, …).
- **MCP server** — Jim plugin's HTTP+SSE endpoint on `127.0.0.1`.
- **Workdir** — per-import directory `<vault>/.jim/imports/<slug>/` holding state + artefacts.
- **Slug** — URL-safe id: `<csv-basename-kebab>-<yyyy-mm-dd-HHMMSS>`.
- **Auth token** — UUIDv4 generated at first plugin enable; required as `Authorization: Bearer <token>`.
- **API version** — major-minor of Jim's MCP contract; advertised via `vault_info` and per-tool `_meta`.
- **`jim-state` block** — fenced ` ```jim-state ` … ```machine block inside`state.md`, parseable by `import_get_state`.
- **Categories picklist** — `allowedCategories` arg + `categories_existing()` union; the validation universe for classification rows.
- **Phase** — one of `init | inspect | map | classify | dryrun | review | commit | done | error` recorded in `state.md`.

## Open questions

- **OQ-01** Workdir retention policy + sweep window (D-03 follow-up). v0 has no auto-purge.
- **OQ-02** Token expiry / rotation policy for shared-dev setups (no policy in v0).
- **OQ-03** Multi-vault discovery file (`.jim/mcp-endpoint.json`) for hosts that prefer auto-discovery — deferred.
- **OQ-04** Whether to expose `transactions_list` / `balance_get` read tools next, or jump to write tools — post-v0.
- **OQ-05** SDK-default path values for `/mcp/sse` and `/mcp/messages` — SRS says "match SDK defaults; do not invent paths". Implementation must confirm actual SDK default route names at the chosen SDK version.
- **OQ-06** Behaviour when user-overridden port is in use: SRS specifies retry-next-3 for random selection — does the same apply when the port is an explicit user override, or should it fail fast? Assumption (to validate): explicit override → fail fast with `Notice`; random selection → retry 3.
- **OQ-07** Whether `categories_existing` excludes soft-deleted transactions' categories — SRS not explicit. Assumption: same view as live data layer (likely includes soft-deleted unless `src/csv/` schema rules say otherwise).
