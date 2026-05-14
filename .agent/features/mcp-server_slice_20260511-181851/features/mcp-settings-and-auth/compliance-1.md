# Compliance iteration 1 — F01 mcp-settings-and-auth

## Acceptance criteria

- AC1 (toggle on generates token+port, persists, status `enabling…`; off retains both): PASS — `src/mcp/runtime.ts:62` (`setEnabled(true)` branch) + `tests/unit/mcp/runtime.test.ts:30` ("enable generates port + token, persists, and reports enabling status") + `tests/unit/mcp/runtime.test.ts:44` ("disable retains token + port and transitions through stopping → stopped").
- AC2 (port input integer-or-empty, out-of-range rejected, doesn't persist): PASS — `src/mcp/port.ts:18` (`parsePortInput`), `src/ui/MCPSection.tsx:78` (`handlePortBlur` writes `setPortError` and skips `onChangePort` on error), `src/mcp/runtime.ts:81` (`setPort` early-returns on invalid). Tests: `tests/unit/mcp/port.test.ts:33` + `tests/unit/mcp/runtime.test.ts:55`.
- AC3 (token row Show/Copy/Regenerate, regenerate Notice text exact): PASS — `src/ui/MCPSection.tsx:90` (`handleShowToggle` w/ 30 s re-mask), `:107` (`handleCopyToken` + Notice "Token copied."), `:124` (`handleRegenerate` + Notice "Jim MCP token regenerated — update host config."), runtime regen in `tests/unit/mcp/runtime.test.ts:69`.
- AC4 (config snippet `<pre>` only when enabled, embeds live port+token, copy button): PASS — `src/ui/MCPSection.tsx:170` (snippet block conditional on `snippet && maskedSnippet`, which only resolve when `enabled && port != null && token != null`), `src/mcp/configSnippet.ts:23` (`buildConfigSnippet`). Tests: `tests/unit/mcp/configSnippet.test.ts:14` ("embeds live port + token + bind url").
- AC5 (`this.mcp` exposes only `port/token/status` plus `onStatusChange`): PASS — `src/mcp/runtime.ts:120` (`createMcpPublic`). Test: `tests/unit/mcp/runtime.test.ts:100` asserts keys are exactly `['onStatusChange','port','status','token']`.
- AC6 (no log line at any level contains raw token): PASS — `src/logging/logger.ts:55` (`alwaysRedactKeys` applied even at debug) + `src/logging/types.ts:25` (`ALWAYS_REDACT_KEYS = ['token','authorization','auth']`). Test: `tests/unit/mcp/tokenLeak.test.ts:17` drives runtime through enable/setPort/regenerate/markRunning/markError/disable and grep-asserts the captured sink lines.
- AC7 (127.0.0.1 documented inline in config snippet help text): PASS — `src/ui/MCPSection.tsx:152` ("Empty = random at next enable. Bind: 127.0.0.1 only.") + `src/mcp/configSnippet.ts:27` (URL literal `http://127.0.0.1:${port}/mcp`).

## Scope coverage

- In scope "New plugin-settings fields `mcp.enabled` / `mcp.port` / `mcp.token`": PASS — `src/mcp/settings.ts:5` + persisted via `src/main.ts:54`.
- In scope "Random port generator + UUIDv4 generator helpers": PASS — `src/mcp/port.ts` + `src/mcp/auth.ts`.
- In scope "Settings tab section with toggle / status / port / masked-token / snippet": PASS — `src/ui/MCPSection.tsx`.
- In scope "Status field reads from `this.mcp.status`": PASS — controller `getSnapshot` bridges `mcpRuntime → MCPSection`, status reflects `mcpRuntime.status`.
- In scope "Public plugin surface `this.mcp = { port, token, status }`": PASS — `src/main.ts` + `src/mcp/runtime.ts:120`.
- In scope "Regenerate flow invokes lifecycle restart callback (wired by F02)": PASS for the F01 half (rotation + persist + status transitions through `regenerating`); F02 will plug its server-restart on top of `regenerateToken` without modifying this code path.
- In scope "Logging redaction guard (NFR-10)": PASS — `tokenLeak.test.ts` covers it end-to-end.

## Out-of-scope audit

- "Actually starting / stopping the server (F02)": CLEAN — no server logic shipped. `McpRuntime.markRunning/markStopped/markError` are pure state hooks F02 will call.
- "Auth-header validation (F03)": CLEAN — no request handlers exist.
- "`Notice` for port-in-use": CLEAN — `markError` only updates status; no Notice emission yet.

## Integration gate (§5.3.1)

Entry points scanned: `src/main.ts`.

Modules created: `src/mcp/{auth,port,settings,configSnippet,runtime,index}.ts`, `src/ui/MCPSection.tsx`, `src/ui/MCPSection.stories.tsx`.

Anchors hit in `src/main.ts`:

- `McpRuntime`, `createMcpPublic`, `normalizeMcpSettings`, `DEFAULT_MCP_SETTINGS`, `McpPublic`, `McpSettings` (imported from `@/mcp`).
- `McpController` (imported from `@/ui/SettingsTabShell`).

`MCPSection` reached one-hop via `src/ui/SettingsTabShell.tsx` (`import { MCPSection } from '@/ui/MCPSection'`), and `SettingsTabShell` is imported by `JimSettingTab`, which is imported by `main.ts`.

Verdict: gate PASS.

## Stub-body gate (§5.3.2)

Scanned all created/edited files. No `throw new Error('not yet …')`, `Promise.reject`, `unimplemented`, `NotImplementedError`, `pass`, or `undefined as any` patterns. All function bodies are functional.

Verdict: gate PASS.

## Storybook coverage gate (§5.3.3)

New eligible UI component: `src/ui/MCPSection.tsx`.

- Sibling story present: `src/ui/MCPSection.stories.tsx` exports nine named stories (Disabled, Enabling, Running, RunningTokenVisible, Stopping, Regenerating, ErrorPort, CustomPort, EmptyVaultName).
- Stylesheet wiring: `.storybook/preview.tsx:4` imports `'../src/styles.css'`.

Verdict: gate PASS.

## QA aggregate

`qa-1.md` verdict: PASS — typecheck 0, lint 0 (pre-existing breakage fixed), tests 250/250, build 857.8 KB / 1024 KB budget.

## Verdict: PASS
