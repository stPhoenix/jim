# Jim MCP Server — Design Doc

## 1. Goal

Expose Jim's domain operations as a local, in-process MCP server so any MCP-compliant host (Leo, Claude Desktop, Cursor, custom agents) can drive Jim from natural language. The server is harness-agnostic: it speaks plain MCP. No host-specific extension points.

## 2. v0 Scope

Single capability: **CSV import driven by an agent.**

- CSV inspection (headers, sample rows, per-column heuristics).
- Mapping authorship (CSV columns → Jim transaction fields).
- Per-row category classification.
- Dry-run validation + dedup + FX backfill check.
- Commit through Jim's existing `src/import/` pipeline.

Out of scope (v0): transactions/accounts/balance/cashflow/FX/settings tools, multi-vault discovery, MCP resources, OAuth, remote (non-localhost) transport.

## 3. Definitions

| Term        | Definition                                                                           |
| ----------- | ------------------------------------------------------------------------------------ |
| MCP host    | The agent harness consuming Jim's server (Leo, Claude Desktop, etc.).                |
| MCP server  | Jim plugin's HTTP+SSE endpoint exposed on `127.0.0.1`.                               |
| Workdir     | Per-import directory `<vault>/.jim/imports/<slug>/` holding state + artefacts.       |
| Slug        | URL-safe id: `<csv-basename-kebab>-<yyyy-mm-dd-HHMMSS>`.                             |
| Auth token  | UUID generated at first plugin start; required as `Authorization: Bearer <token>`.   |
| API version | Major-minor of Jim's MCP contract; advertised via `vault_info` and per-tool `_meta`. |

## 4. Transport

- **Protocol**: MCP over HTTP+SSE per `@modelcontextprotocol/sdk` server class.
- **Bind**: `127.0.0.1` only. No external interface.
- **Port**: random in `[20000, 40000)` selected at first plugin start. Stored in plugin settings (`mcp.port`). Reused on subsequent starts. User may override in Settings tab.
- **Path**: server root at `/mcp`. SSE stream at `/mcp/sse`. Tool calls at `/mcp/messages` (or whatever the SDK defaults). Match SDK defaults — do not invent paths.
- **Per-vault instance**: one server per Jim plugin instance = one per open vault = one port per vault. Multi-vault users see distinct ports per vault in each vault's settings.

## 5. Auth

- **Token**: UUID v4 generated at first plugin start. Stored in plugin settings (`mcp.token`). User can regenerate via a settings button (invalidates existing host configs).
- **Required header**: `Authorization: Bearer <token>` on every HTTP request, including the SSE handshake.
- **Reject** with `401` + JSON-RPC error `-32001` ("auth required") on missing/wrong token.
- **CORS**: not needed (localhost-to-localhost is not a browser context). Set `Access-Control-Allow-Origin: null` to be explicit.
- No rate limiting in v0. Add if abuse observed.

## 6. Lifecycle

| Event                               | Action                                                                                                                                                                          |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plugin `onload`                     | Server is **opt-in**: stays stopped unless `mcp.enabled === true`. When enabled, start async (do not block onload). Bind random port if unset. Log `mcp.server.start { port }`. |
| User enables in settings            | Generate token + port if unset. Start server.                                                                                                                                   |
| User disables in settings           | Stop server. Token + port retained.                                                                                                                                             |
| Port in use                         | Try next 3 ports. Persistent failure → Notice "Jim MCP port unavailable; configure manually in settings." Server stays down.                                                    |
| Plugin `onunload`                   | Drain in-flight requests (≤ 5 s grace), close SSE streams, stop server. Log `mcp.server.stop`.                                                                                  |
| Token regenerated (settings action) | Stop server, restart with new token. Notice "Jim MCP token regenerated — update host config."                                                                                   |
| `FinanceDb` in mid-flush            | MCP tool calls awaiting writes wait for the flush, then proceed. Single DB handle, no race.                                                                                     |
| Two `import_commit` calls overlap   | Serialized at the MCP tool layer (single in-flight commit per server). Second call awaits or rejects with `-32013 phase-mismatch` if same slug.                                 |

Server never restarts on settings change other than token/port. Tool implementation is hot-swappable in dev (esbuild watch).

## 7. Settings UI

Section: **"MCP server"** in Jim's settings tab.

| Field          | Type                                          | Notes                                                                                                                          |
| -------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Enable server  | toggle                                        | **Default off (opt-in).** Enabling generates token + port if unset and starts the server. Disabling stops it; values retained. |
| Status         | read-only                                     | `running on port <n>` / `stopped` / `error: <msg>`                                                                             |
| Port           | number input                                  | empty = random at next enable; explicit override otherwise. Change requires server restart.                                    |
| Token          | masked text + copy button + regenerate button | "Show" to reveal; "Regenerate" rotates token on demand and restarts the server. Host config must be updated after rotation.    |
| Config snippet | read-only `<pre>`                             | Pre-formatted JSON for popular hosts; copy button. Only shown when enabled.                                                    |

Config snippet example (rendered with current port/token filled in):

```json
{
  "mcpServers": {
    "jim-<vault-name>": {
      "url": "http://127.0.0.1:<port>/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

## 8. Tool catalog (v0)

All tools snake_case. Host namespaces as `mcp.<serverId>.<tool>` — Jim does not prefix.

| Tool                           | Confirmation | Purpose                                                                                                                                                                                                                                                                              |
| ------------------------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `vault_info`                   | no           | Returns vault metadata + API version for the agent to verify it's talking to the right vault.                                                                                                                                                                                        |
| `csv_inspect`                  | no           | Profiles a CSV file at a **vault-relative path** (resolved against vault root). Writes `profile.json` into workdir if `slug` provided; always returns the profile inline. Paths outside vault → `-32016 path-out-of-vault`.                                                          |
| `categories_existing`          | no           | Returns `string[]` of categories already present in DB (FYI for the agent; doesn't constrain classifier choice).                                                                                                                                                                     |
| `import_create_workdir`        | no           | Creates `.jim/imports/<slug>/` and seeds `state.md`. Returns absolute workdir + slug.                                                                                                                                                                                                |
| `import_write_mapping`         | no           | Validates `ImportMapping` and writes `mapping.json` into workdir. Rejects invalid mapping with structured error.                                                                                                                                                                     |
| `import_write_classifications` | no           | Appends classification rows to `classifications.jsonl`. Idempotent on `rowIndex` (latest write wins). Hardened: each `item.category` must be in `allowedCategories ∪ categories_existing()`; otherwise the whole call rejects with `-32017 unknown-category` listing offending rows. |
| `import_dry_run`               | no           | Reads workdir, applies mapping, validates against `csvRowSchema`, dedup-checks via `computeTxnId`. FX behavior: probes Frankfurter **reachability** + reports missing `(date, currency)` pairs — **does not write** to `fx_rates`. Writes `dryrun-report.json`.                      |
| `import_commit`                | **yes**      | Runs `src/import/` pipeline through `FinanceDb` inside one SQL transaction. FX behavior: **writes** missing rates into `fx_rates` via Frankfurter during the import; on partial FX failure proceeds and flags `fxBackfillStatus: 'partial'                                           | 'failed'`in result. Writes`result.json`. Returns summary. |
| `import_get_state`             | no           | Returns parsed `state.md`. Resume helper.                                                                                                                                                                                                                                            |
| `import_get_instructions`      | no           | Returns orchestration prose (same text as the MCP prompt body). Fallback for hosts without prompt support.                                                                                                                                                                           |

### Tool inputs / outputs (names + field lists only)

**`vault_info`** — input: none.
Output: `{ vaultName, vaultPath, jimVersion, apiVersion }`.

**`csv_inspect`** — input: `{ vaultRelCsvPath, slug? }`.
Output: `CsvProfile`. Path resolved against vault root; rejects if it escapes vault.

**`categories_existing`** — input: none.
Output: `{ categories: string[] }`.

**`import_create_workdir`** — input: `{ vaultRelCsvPath }`.
Output: `{ slug, absWorkdir, vaultRelWorkdir }`. Path resolved against vault root; rejects if it escapes vault.

**`import_write_mapping`** — input: `{ slug, mapping: ImportMapping }`.
Output: `{ ok: true }` or structured error.

**`import_write_classifications`** — input: `{ slug, items: Classification[], allowedCategories?: string[] }`.
Output: `{ ok: true, written: number, totalRecorded: number }`.
Validation: every `item.category ∈ (allowedCategories ∪ categories_existing())`. Rejection error includes offending `rowIndex`s and the unknown values. `allowedCategories` is typically the skill's picklist passed verbatim; on a fresh DB it is the only source of accepted values.

**`import_dry_run`** — input: `{ slug }`.
Output: `DryRunReport`.

**`import_commit`** — input: `{ slug }`.
Output: `ImportResult`.

**`import_get_state`** — input: `{ slug }`.
Output: `ImportState`.

**`import_get_instructions`** — input: `{ slug? }`.
Output: `{ instructions: string }`. The returned text is **the same source-of-truth file** that backs the `import_csv` MCP prompt (`src/mcp/prompts/importCsv.template.md`). When `slug` is provided, the rendered text additionally embeds the current `state.md` machine block so an agent can resume mid-flow.

### Acceptance criteria (per tool)

One bullet line per tool. Implementation-level test cases derive from these.

- `vault_info` — returns the live vault name + absolute root + Jim plugin version + `apiVersion: "1.0"`; never errors.
- `csv_inspect` — rejects out-of-vault paths with `-32016`; profile is deterministic for a given file (same inputs → byte-equal `profile.json`); `dateFormatCandidates` is non-empty when any column has ≥80% values matching a known format; on `slug` provided, writes `profile.json` to workdir atomically (temp file + rename).
- `categories_existing` — returns the `DISTINCT category` set from `transactions` table, sorted lexicographically, with `Uncategorized` filtered out only if empty-string-equivalent in DB.
- `import_create_workdir` — slug is unique per call (timestamp-based); workdir mkdir is idempotent on collision (retries with suffix); writes seed `state.md` with phase `init` and all required fields; rejects out-of-vault paths.
- `import_write_mapping` — Zod-validates `ImportMapping`; rejects with `-32011` listing the offending field; on success overwrites prior `mapping.json` (last write wins); updates `state.md updatedAt`.
- `import_write_classifications` — rejects whole batch on any `unknown-category` (`-32017`) with offending `rowIndex` list; upserts by `rowIndex` (last-wins); returns running count; durable append (`fsync` or equivalent before ack).
- `import_dry_run` — fails fast with `-32012 workdir-missing` or `-32011 mapping-invalid` when prerequisites absent; produces a stable JSON shape regardless of CSV size; never writes to DB or `fx_rates`.
- `import_commit` — serialized: at most one in-flight commit per server; same-slug overlap rejects `-32013`; runs inside one SQL transaction; on FX provider failure the row inserts still commit, `fxBackfillStatus` reflects partial state; emits `mcp.import.commit` log event with counts.
- `import_get_state` — parses the fenced `jim-state` block in `state.md`; on missing slug returns `-32012`.
- `import_get_instructions` — returns prompt body verbatim; equal to the body the host renders for the `import_csv` prompt (modulo arg substitution); when `slug` provided, appended block contains the current `state.md` machine block.

### Data shape names + fields

**`CsvProfile`**:

- `headers: string[]`
- `rowCount: number`
- `delimiter: ',' | ';' | '\t' | '|'`
- `encoding: 'utf-8' | 'utf-16' | 'unknown'`
- `sampleRows: object[]` — first 5 + 5 random + last 5
- `perColumn: Record<header, ColumnProfile>`

**`ColumnProfile`**:

- `typeGuess: 'date' | 'number' | 'string' | 'mixed'`
- `dateFormatCandidates: string[]` — date-fns format strings, ranked by match ratio
- `numericSign: 'always-positive' | 'always-negative' | 'mixed' | 'na'`
- `currencyHints: string[]` — ISO codes detected in sample values
- `emptyRatio: number` — 0..1
- `distinctSampleValues: string[]` — capped at 20

**`ImportMapping`**:

- `csvFields: { date, amount, currency?, description, account?, category?, transactionId?, transferId? }` — each value = CSV header name
- `dateFormat: string` — date-fns format string
- `amountSign: 'as-is' | 'invert' | 'split-credit-debit'`
- `splitCredit?: { credit: string, debit: string }` — when `amountSign === 'split-credit-debit'`
- `defaultAccount?: string`
- `defaultCurrency?: string`
- `skipRows?: number`

**`Classification`** (one line in `classifications.jsonl`):

- `rowIndex: number` — 0-based, header excluded
- `category: string`
- `confidence?: 0..1` — optional

**`DryRunReport`**:

- `totalRows: number`
- `validRows: number`
- `invalidRows: { rowIndex, field, reason }[]`
- `dupRows: { rowIndex, txnId, existingId }[]`
- `newCategories: string[]`
- `newAccounts: string[]`
- `fxBackfill: { currency: string, missingDates: number, status: 'ok' | 'pending' | 'failed' }[]`
- `warnings: string[]`

**`ImportResult`**:

- `inserted: number`
- `skipped: number`
- `failed: number`
- `fxBackfillStatus: 'ok' | 'partial' | 'failed'`
- `durationMs: number`

**`ImportState`** (parsed from `state.md` machine block):

- `jimApiVersion: number`
- `slug: string`
- `csvPath: string`
- `workdir: string`
- `phase: 'init' | 'inspect' | 'map' | 'classify' | 'dryrun' | 'review' | 'commit' | 'done' | 'error'`
- `classifyCursor?: { row: number, total: number }`
- `lastError?: string`
- `startedAt: string` — ISO
- `updatedAt: string` — ISO

## 9. Prompt catalog (v0)

One MCP prompt: **`import_csv`**.

**Args** (SDK-native substitution per D-06):

- `csv_path` (required, string) — vault-relative path to the CSV file. Outside-vault paths refused by `csv_inspect` / `import_create_workdir`.
- `categories` (optional, string) — comma-separated override of the default picklist. When empty / absent, defaults are used.

**Source of truth**: the prompt body lives at `src/mcp/prompts/importCsv.template.md` in the Jim repo. `import_get_instructions` returns the **identical text**, modulo arg substitution + (optionally) an appended `state.md` machine block. Loading: server reads the file at startup, caches it; templating done by the SDK prompt API.

**Default allowed categories**: shipped at `src/mcp/prompts/categories.default.json`, a flat JSON string array. Embedded into the rendered prompt under the "Allowed categories" section unless the `categories` arg overrides. v0 list (34 entries, ordered for display):

```json
[
  "Groceries",
  "Restaurants",
  "Coffee & Snacks",
  "Rent",
  "Utilities",
  "Internet & Phone",
  "Public Transport",
  "Fuel",
  "Taxi & Rideshare",
  "Vehicle Maintenance",
  "Clothing",
  "Electronics",
  "Home & Furnishing",
  "Personal Care",
  "Healthcare",
  "Pharmacy",
  "Insurance",
  "Subscriptions",
  "Entertainment",
  "Travel",
  "Education",
  "Salary",
  "Bonus",
  "Interest & Dividends",
  "Refunds",
  "Gifts",
  "Charity",
  "Taxes",
  "Bank Fees",
  "Loan Payment",
  "Transfer",
  "Cash Withdrawal",
  "Investments",
  "Uncategorized"
]
```

Hosts without `prompts/list` support fall back to calling `import_get_instructions` first.

### 9.1 Prompt body (canonical text)

Reproduced verbatim. Implementation copies this into `src/mcp/prompts/importCsv.template.md` byte-for-byte. The `{{csv_path}}` / `{{categories_block}}` markers indicate where the SDK substitutes args at render time; the template engine is the MCP SDK's own.

```markdown
# Jim CSV import

You are driving a Jim transaction CSV import via the Jim MCP server. Work through the phases below in order. Persist progress in the workdir so the import resumes cleanly across sessions.

## Inputs

- CSV file (vault-relative path): `{{csv_path}}`
- Allowed categories: see "Allowed categories" below.

## Allowed categories

{{categories_block}}

Pick exactly one per row. If a row looks like a transfer between own accounts, use `Transfer`. Use `Uncategorized` only when no other category fits.

## Phases

For every phase: do the work, append one line to `decisions.md` explaining the choice, update `state.md` to the next phase. `state.md` is the resume anchor.

### 1. setup

- Call `vault_info`. Confirm `apiVersion` is `1.0`. On mismatch, stop and report.
- Call `import_create_workdir({ vaultRelCsvPath: "{{csv_path}}" })`. Record `slug` and `absWorkdir`. From here on the workdir is your scratchpad.

### 2. inspect

- Call `csv_inspect({ vaultRelCsvPath: "{{csv_path}}", slug })`. `profile.json` lands in the workdir.
- If the response is bulky, read `profile.json` from disk via your host's file tools rather than re-requesting.
- `dateFormatCandidates` is ranked by match ratio; pick the top one unless evidence says otherwise.

### 3. plan

- Write `plan.md` to the workdir via your host's Write tool. Cover: column-to-Jim-field mapping, chosen `dateFormat`, chosen `amountSign` rule, row count, batch size for classification. Keep it short.

### 4. map

- Author the `ImportMapping`:
  - `csvFields`: pick CSV headers for `date`, `amount`, `currency` (omit + use `defaultCurrency` if the CSV lacks it), `description`, optionally `account`, `category`, `transactionId`, `transferId`.
  - `dateFormat`: date-fns format string, typically `dateFormatCandidates[0]`.
  - `amountSign`: `as-is` when sign already reflects credit/debit; `invert` when expenses are stored positive; `split-credit-debit` when two columns hold the halves (then set `splitCredit`).
  - `defaultAccount` / `defaultCurrency` only when the CSV lacks the column.
  - `skipRows` only when a banner row follows the header.
- Call `import_write_mapping({ slug, mapping })`. On `-32011 mapping-invalid`, read `data.details`, fix, retry.

### 5. classify

- Read the CSV via your host's file tools. Iterate rows in batches of 50.
- For each row: choose one allowed category.
- After every batch, call `import_write_classifications({ slug, items, allowedCategories })` where `allowedCategories` is the picklist passed verbatim. On `-32017 unknown-category`, fix the offending items and resend them only.
- Update `state.md classifyCursor` between batches so resume works.

### 6. dryrun

- Call `import_dry_run({ slug })`. Read `dryrun-report.json` if the response is summary-only.
- Branch on findings:
  - `invalidRows.length > 0`: report row + field + reason to the user. Ask: fix mapping or drop those rows? If drop, rewrite `classifications.jsonl` minus those `rowIndex`s and dry-run again.
  - `dupRows.length > 0`: state they'll be auto-skipped on commit. Proceed unless the user objects.
  - `newCategories.length > 0`: list to the user; confirm acceptable. (These are all from the allowed list — they're just not in DB yet.)
  - `newAccounts.length > 0`: list to the user; confirm they should be created.
  - `fxBackfill[].status === 'failed'`: warn that commit will proceed; main-currency display for those rows needs manual FX retry later.

### 7. commit

- Call `import_commit({ slug })`. This is confirmation-gated — the host will prompt the user.
- On deny: stop. `state.md` stays at `review`.
- On allow: write `result.md` to the workdir with counts + duration + FX status.

### 8. done

- Update `state.md` to `phase: done`.
- Report the final summary to the user in chat — counts (inserted / skipped / failed), FX status, workdir path.

## Resume

If the user asks to resume a prior import:

1. Scan `<vault>/.jim/imports/` for the most recent slug, or accept a slug they give you.
2. Call `import_get_state({ slug })`.
3. Jump to `phase`. Use `classifyCursor` to continue the classification loop where it left off.

## Errors

Every MCP error carries `data.reason` + `data.details`. Read both. Recovery:

- `-32001 auth-required`: token rotated. Tell the user to update host config.
- `-32011 mapping-invalid`: read `details`, revise the mapping, retry `import_write_mapping`.
- `-32012 workdir-missing`: the slug is wrong or the workdir was deleted. Confirm with the user; create a new workdir if needed.
- `-32013 phase-mismatch`: another commit is in flight, or you skipped a phase. Read `state.md`, advance through missing phases.
- `-32016 path-out-of-vault`: file outside the vault. Ask the user where to place it inside the vault, then Write a copy there.
- `-32017 unknown-category`: category not in `allowedCategories ∪ categories_existing`. Fix the offending items only and resend.
- `-32020 fx-unavailable`: Frankfurter unreachable during dry-run. Proceed; commit will retry. If still failing at commit, the result flags `fxBackfillStatus`.

## Style

- Be terse with the user. Surface summaries (counts, samples). No row-by-row narration.
- Append to `decisions.md` per phase — never overwrite it.
- Don't ask the user to confirm reads or dry-runs. The commit is the only gated step; the host handles its prompt.
- If `result.md` and `state.md phase: done` exist, the import is finished. Don't re-run it without an explicit user request.
```

### 9.2 Substitution contract

- `{{csv_path}}` → value of the `csv_path` arg, raw.
- `{{categories_block}}` → either:
  - When `categories` arg is empty/absent: a bulleted list of the entries in `src/mcp/prompts/categories.default.json`.
  - When `categories` arg is present: a bulleted list of the comma-separated entries, trimmed, deduped, preserving input order.

Anything else in `{{ }}` is left literal (failure-safe). Substitution is one-pass, no recursion.

## 10. Workdir layout

```
<vault>/.jim/imports/<slug>/
├── plan.md                 agent narrative, written at start of phase 'map'
├── state.md                machine block (YAML-ish) + free-text trailer; agent + Jim both update
├── decisions.md            agent rationale per phase, append-only journal
├── profile.json            written by csv_inspect
├── mapping.json            written by import_write_mapping
├── classifications.jsonl   written by import_write_classifications (append/upsert)
├── dryrun-report.json      written by import_dry_run
├── result.json             written by import_commit
└── errors.jsonl            written by Jim on row-level failures
```

Workdir is owned by Jim for structured files (`profile.json`, `mapping.json`, `classifications.jsonl`, `dryrun-report.json`, `result.json`, `errors.jsonl`) — written through Jim tools.
Markdown files (`plan.md`, `state.md`, `decisions.md`) are owned by the agent via the host's Write tool.

`state.md` machine block uses a fenced ` ```jim-state ` … ```block parseable by`import_get_state`. Everything outside the fence is free-text.

## 11. Error model

All tool errors are MCP JSON-RPC errors with structured `data`:

```
{ code, message, data: { reason, hint?, details? } }
```

| Code     | `reason` examples                                                                                           |
| -------- | ----------------------------------------------------------------------------------------------------------- |
| `-32001` | `auth-required`                                                                                             |
| `-32602` | `invalid-input` — Zod validation failure, includes path + expected                                          |
| `-32010` | `csv-parse-failed` — encoding / delimiter / malformed rows                                                  |
| `-32011` | `mapping-invalid` — unknown CSV column, bad date format, etc.                                               |
| `-32012` | `workdir-missing` — slug refers to nonexistent workdir                                                      |
| `-32013` | `phase-mismatch` — e.g. commit before dry-run completes, or concurrent commit on the same slug              |
| `-32014` | `db-flush-failed` — sql.js or vault write error                                                             |
| `-32016` | `path-out-of-vault` — input CSV path resolves outside the vault root                                        |
| `-32017` | `unknown-category` — classification item uses a category not in `allowedCategories ∪ categories_existing()` |
| `-32020` | `fx-unavailable` — Frankfurter unreachable during backfill                                                  |

User-facing errors emitted via `Notice` only when Jim is the actor; pure tool errors stay on the wire.

## 12. Versioning

- `apiVersion` returned by `vault_info` is `<major>.<minor>` string. v0 ships `1.0`.
- Each tool's `_meta` carries `{ since: "1.0", deprecatedSince?: string }`.
- Breaking change → bump major, keep old tool name routed for one minor at least.
- Schema additions are minor bumps.

## 13. Bundle + perf

- `@modelcontextprotocol/sdk` server lazy-imported inside `mcp/server.ts` start function — not at top of `main.ts`. Measure delta vs 1 MB budget; if > 100 KB on initial bundle, gate behind dynamic import on first MCP-enabled load.
- Server startup target: < 200 ms post `onload`.
- `csv_inspect` profile on 10k-row CSV: < 1 s.
- `import_dry_run` on 10k rows: < 2 s (mostly Zod + dedup hashing).
- `import_commit` on 10k rows: < 5 s excluding FX backfill.

### 13.1 Smoke fixture

A self-contained fixture lives at `tests/fixtures/mcp-import/` and ships an end-to-end golden-path scenario the integration test mounts:

```
tests/fixtures/mcp-import/
├── sample.csv                 small (~20 rows), two currencies, one duplicate, one transfer pair
├── expected/
│   ├── profile.json
│   ├── mapping.json
│   ├── classifications.jsonl
│   ├── dryrun-report.json     redacted timestamps
│   └── result.json
└── README.md                  one-paragraph description of the scenario
```

Integration test boots an in-memory `FinanceDb`, starts the MCP server on an ephemeral port, drives the tools in the canonical sequence, asserts byte-equality (modulo timestamps) against `expected/*`. Failing this test gates release.

## 14. Logging

Uses existing `src/logging/` sink. Events:

- `mcp.server.start { port }`
- `mcp.server.stop`
- `mcp.auth.fail { remote }` — log remote addr for visibility
- `mcp.tool.invoke.start { tool, slug? }`
- `mcp.tool.invoke.ok { tool, durationMs }`
- `mcp.tool.invoke.error { tool, code, reason }`
- `mcp.import.commit { slug, inserted, skipped, failed, durationMs }`

No request bodies above `debug` level (CSV contents are user-private).

## 15. File layout (Jim repo)

```
src/mcp/
├── server.ts          HTTP+SSE bootstrap, lifecycle, lazy SDK load
├── auth.ts            token gen, header check, regenerate
├── port.ts            random-port selection + persistence
├── settings.ts        getters/setters bridging plugin settings
├── tools/
│   ├── vaultInfo.ts
│   ├── categoriesExisting.ts
│   ├── csvInspect.ts
│   ├── importWorkdir.ts
│   ├── importMapping.ts
│   ├── importClassifications.ts
│   ├── importDryRun.ts
│   ├── importCommit.ts
│   └── importState.ts
├── prompts/
│   ├── importCsv.ts            registration glue + arg substitution + body load
│   ├── importCsv.template.md   canonical prompt body (verbatim §9.1); also returned by import_get_instructions
│   └── categories.default.json default allowed categories (verbatim §9 array)
├── workdir.ts         path resolution, slug generation, state.md parse/write, fenced jim-state block I/O
├── types.ts           CsvProfile, ImportMapping, Classification, DryRunReport, ImportResult, ImportState
└── schemas.ts         Zod schemas for tool inputs + workdir files (re-uses csvRowSchema from src/csv/)
```

Public API exposed on plugin instance: `this.mcp = { port, token, status }` for the settings tab to read. No business-logic surface exported — settings UI talks only to those three fields.

## 16. Decisions

| #    | Decision                                              | Resolution                                                                                                                                                                                                                                                         |
| ---- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-01 | Server enable default                                 | **Opt-in.** Default off. User must enable in settings; surfaces the token + port + config snippet only after enabling. Reduces surprise, makes the trust boundary explicit.                                                                                        |
| D-02 | Token rotation                                        | **On-demand via settings only.** No automatic rotation, no expiry. Rotating restarts the server; user must update host config. Workdirs are not tied to the token (token gates only the wire).                                                                     |
| D-03 | Workdir retention                                     | **Defer to v1.** No auto-purge in v0. User can delete `<vault>/.jim/imports/<slug>/` manually. Retention sweep may align with the existing soft-delete retention worker later.                                                                                     |
| D-04 | Concurrent `import_commit`                            | **Serialize at the MCP tool layer.** Single in-flight commit per server. Overlapping calls on the same slug reject `-32013 phase-mismatch`; calls on different slugs queue. Avoids dedup races even within DB transactions.                                        |
| D-05 | `csv_inspect` path scope                              | **Vault-only.** Input is vault-relative; resolved against vault root with a path-traversal guard; paths escaping the vault → `-32016 path-out-of-vault`. Same rule applies to `import_create_workdir`. Shrinks the blast radius of a compromised host.             |
| D-06 | MCP prompt arg substitution                           | **SDK-native.** Use `@modelcontextprotocol/sdk` prompt arg mechanism; no templating engine, no string concat in the prompt body.                                                                                                                                   |
| D-07 | Category validation in `import_write_classifications` | **Harden.** Each `item.category` must be in `allowedCategories ∪ categories_existing()`; `allowedCategories` is the skill's picklist passed per call. On rejection, return `-32017 unknown-category` listing offending rows. Prevents typo-driven category sprawl. |

## 17. Open Decisions (post-v0)

- Workdir retention sweep window + policy (D-03 follow-up).
- Token expiry / rotation policy for shared-dev setups.
- Multi-vault discovery file (`.jim/mcp-endpoint.json`) for hosts that prefer auto-discovery over manual config.
- Whether to expose `transactions_list`/`balance_get` read tools next, or jump to write tools.
