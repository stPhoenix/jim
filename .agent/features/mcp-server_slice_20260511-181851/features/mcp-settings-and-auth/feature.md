# F01 — MCP settings UI, port + token persistence

## Purpose

Foundation feature: add a "MCP server" section to Jim's existing settings tab that stores the bearer token + port + enable flag in plugin settings, generates UUIDv4 + random port on first enable, and surfaces the host config snippet so users can copy/paste into Leo / Claude Desktop / Cursor configs. Everything downstream (server lifecycle, auth check, tools) reads from these fields. Covers [`context.md#fr-02`](../../context.md), [`context.md#fr-03`](../../context.md), [`context.md#fr-05`](../../context.md), [`context.md#fr-24`](../../context.md), [`context.md#nfr-06`](../../context.md), [`context.md#nfr-10`](../../context.md).

## Scope

In scope

- New plugin-settings fields: `mcp.enabled: boolean` (default `false`), `mcp.port: number | null`, `mcp.token: string | null`.
- Random port generator (`[20000, 40000)`) + UUIDv4 generator helpers.
- Settings-tab section "MCP server" with: enable toggle, status text, port input, masked token + Show/Copy/Regenerate buttons, config snippet `<pre>`.
- Status field reads from `this.mcp.status` plugin-public surface (placeholder writer in F02; F01 just renders).
- Public plugin surface `this.mcp = { port, token, status }` for the settings tab.
- Regenerate flow invokes a callback (wired by F02) that stops + restarts the server with the new token, then emits a `Notice` "Jim MCP token regenerated — update host config."
- Logging redaction guard: token never appears in log lines (NFR-10).

Out of scope

- Actually starting / stopping the server (F02).
- Auth-header validation (F03).
- All `Notice` emissions related to port-in-use (F02 owns the lifecycle paths).

## Acceptance criteria

1. Toggling **Enable server** off → on generates a token (UUIDv4) and port (random in `[20000, 40000)`) when either is unset, persists to plugin settings via `saveData`, and renders status placeholder `enabling…`; turning back off retains both values (FR-02, FR-03, FR-05).
2. **Port** input accepts an integer or empty string; empty = "random at next enable"; non-numeric or out-of-range input rejects with inline error and does not persist (FR-02).
3. **Token** field shows `••••••••` by default; Show toggles visibility; Copy writes the raw token to the clipboard via Obsidian's clipboard API and surfaces a `Notice` "Token copied"; Regenerate prompts for confirmation, rotates the UUID, persists, invokes the lifecycle-restart callback, then surfaces `Notice` "Jim MCP token regenerated — update host config." (FR-03, FR-05).
4. **Config snippet** `<pre>` renders only when `mcp.enabled === true`; embeds the live `mcp.port` and `mcp.token` into the JSON template from [`context.md#fr-05`](../../context.md); a Copy button writes the snippet to clipboard.
5. Plugin-public surface `this.mcp` exposes only `{ port, token, status }`; no business-logic accessor leaks (FR-24).
6. No log line at any level contains the raw token value (NFR-10) — verified with a unit test that intercepts the logger and grep-asserts.
7. Bind constraint `127.0.0.1` is documented inline in the config snippet help text (NFR-06).

## Dependencies

- Existing settings tab host: see [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) (`src/ui/SettingsTabShell.tsx`, `src/runtime/`).
- Plugin `loadData` / `saveData` mirror at `<vault>/.jim/config.json`: see [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md).
- Logger redaction: see [`.agent/standards/code-style.md`](../../../../standards/code-style.md) (Logging section).
- No prior feature deps.

## Implementation notes

- Settings UI lives under [`src/ui/SettingsTabShell.tsx`](../../../../standards/project-structure.md) per project structure; add an `MCPSection` React component beside existing sections, scoped under `.jim-root`.
- Zustand is not the right home for MCP settings — they are plugin-level config, not view state; persist through `loadData` / `saveData` per [`.agent/standards/code-style.md`](../../../../standards/code-style.md) (Zustand section).
- UUID + port helpers belong in `src/mcp/auth.ts` and `src/mcp/port.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) §src/.
- Obey [`.agent/standards/code-style.md`](../../../../standards/code-style.md) Obsidian-Plugin-Patterns (`Notice` for user-visible errors), Async-&-Concurrency rules, and the Logging redaction rule.
- Framework-first: prefer Obsidian's `Setting` builder API for the form rows; only drop to raw React/Tailwind when Obsidian's primitive cannot render the masked-token row.

## Open questions

- Should the Regenerate confirmation be an Obsidian `Modal` or the simpler `confirm()` dialog? Default: lightweight inline `Modal` to match the existing TxnEditModal pattern.
- Port-input validation messaging — show inline error vs `Notice`? Default: inline + disable Save until valid.
