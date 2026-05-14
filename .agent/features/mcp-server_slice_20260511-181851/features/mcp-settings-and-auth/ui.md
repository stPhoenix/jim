# F01 — UI · MCP server settings section

## Layout

Embedded inside Jim's existing settings tab. New section header "MCP server" above existing sections (or below — final placement TBD by the implementor; prefer "first" since it gates new server access).

Disabled state (toggle off):

```
┌─ MCP server ────────────────────────────────────────────────┐
│                                                             │
│  Enable server                              [  OFF  ]       │
│  Local MCP endpoint for agent hosts. Off by default.        │
│                                                             │
│  Status               stopped                               │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Enabled state (toggle on, token + port set):

```
┌─ MCP server ────────────────────────────────────────────────┐
│                                                             │
│  Enable server                              [  ON   ]       │
│                                                             │
│  Status               running on port 28475                 │
│                                                             │
│  Port                 [ 28475 ]   (empty = random)          │
│                       Bind: 127.0.0.1 only.                 │
│                                                             │
│  Token                ••••••••••••••••••••••••••••••••     │
│                       [ Show ]  [ Copy ]  [ Regenerate ]    │
│                                                             │
│  Host config snippet                                        │
│  ┌─────────────────────────────────────────────────────┐   │
│  │ {                                                   │   │
│  │   "mcpServers": {                                   │   │
│  │     "jim-<vault-name>": {                           │   │
│  │       "url": "http://127.0.0.1:28475/mcp",          │   │
│  │       "headers": {                                  │   │
│  │         "Authorization": "Bearer ********"          │   │
│  │       }                                             │   │
│  │     }                                               │   │
│  │   }                                                 │   │
│  │ }                                                   │   │
│  └─────────────────────────────────────────────────────┘   │
│  [ Copy snippet ]                                           │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

Error state (port bind failed — value provided by F02):

```
│  Status               error: port 28475 in use             │
```

## State machine

States of `MCPSection` component:

```
stateDiagram-v2
    [*] --> Disabled
    Disabled --> Enabling: toggle on
    Enabling --> Running: lifecycle ack { port }
    Enabling --> ErrorPort: lifecycle reports port-in-use
    Running --> Stopping: toggle off
    Running --> Regenerating: click Regenerate (confirm)
    Regenerating --> Running: lifecycle ack new token
    Stopping --> Disabled: lifecycle ack
    ErrorPort --> Disabled: toggle off
    ErrorPort --> Enabling: edit port + toggle on
    Running --> TokenVisible: click Show
    TokenVisible --> Running: click Hide
    Running --> CopyToast: click Copy / Copy snippet
    CopyToast --> Running: Notice auto-dismiss
```

Triggers map cleanly to the FR-05 control surface; the lifecycle states (`Enabling`, `Running`, `Stopping`, `ErrorPort`) reflect what F02 reports via the `this.mcp.status` field.

## Event flow

1. User toggles **Enable server** → component sets `mcp.enabled = true` via `saveData`, calls lifecycle callback `start()`; state moves `Disabled` → `Enabling`. Lifecycle finishes and writes `this.mcp.status = "running on port <n>"` → component re-renders to `Running`, snippet block becomes visible.
2. User edits **Port** while disabled → in-memory only; on next enable the new value is read. Editing while enabled is allowed but rendered as "restart required" hint; on toggle-off-then-on the new port is used.
3. User clicks **Show** → token unmasked locally; never logged. Auto re-mask on blur or after 30 s timer.
4. User clicks **Copy** → writes raw token to clipboard via Obsidian's clipboard helper; `Notice` "Token copied." Token never enters the log.
5. User clicks **Regenerate** → opens confirmation `Modal` ("This invalidates existing host configs. Continue?"). On confirm: rotate UUID, `saveData`, call lifecycle `restart()`, `Notice` "Jim MCP token regenerated — update host config." State briefly transitions `Running` → `Regenerating` → `Running`.
6. User clicks **Copy snippet** → assembles the JSON with live port + token (no masking in the copied text), writes to clipboard, `Notice` "Snippet copied."
7. Lifecycle (F02) updates `this.mcp.status` to `error: <msg>` → component renders `ErrorPort` state; user can edit port and retry by toggling off → on.

## Component mapping

Components implement under `src/ui/` per [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md) (UI Layer) + [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).

- `MCPSection` — new component in `src/ui/SettingsTabShell.tsx` tree (or sibling file `MCPSection.tsx`).
- Form rows: prefer Obsidian's native `Setting` builder where it fits; raw React + Tailwind for the masked-token row + snippet `<pre>`.
- Icons: `lucide-react` (eye / eye-off / copy / refresh-cw).
- `Notice` from `obsidian` for transient feedback.
- Confirmation: small Obsidian `Modal` wrapper.
- No Zustand — settings are plugin-config, not view state.

## Storybook

Stories colocated next to the component, per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md) (`*.stories.tsx` next to source). Stories use the Obsidian theme decorator from `.storybook/preview.ts`; mocks for `Notice` + clipboard live in `src/ui/chat/__stories__/mocks/` (add fresh ones if no equivalent exists — see "mocks" column below).

| component                                                | story file                              | variants                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | mocks                                                                                                                                               |
| -------------------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MCPSection`                                             | `src/ui/MCPSection.stories.tsx`         | `Disabled` (toggle off, no token/port) · `Enabling` (toggle on, status "enabling…") · `Running` (token + port + snippet visible, token masked) · `RunningTokenVisible` (Show clicked, token shown) · `Stopping` (toggle just turned off, status "stopping…") · `Regenerating` (Regenerate confirmed, status "regenerating…") · `ErrorPort` (status `error: port <n> in use`) · `CustomPort` (user typed port `30000`, not yet enabled) · `EmptyVaultName` (snippet falls back to `jim-default`) | New `mcpStatusFixtures.ts` with one fixture per state · existing `Notice` shim · clipboard mock that records writes for the Copy story interaction. |
| `MCPSectionTokenRow` (extracted sub-component, optional) | `src/ui/MCPSectionTokenRow.stories.tsx` | `Masked` · `Visible` · `RegenerateConfirmOpen`                                                                                                                                                                                                                                                                                                                                                                                                                                                  | reuse fixtures above.                                                                                                                               |

Every state in the State machine maps to ≥1 variant: `Disabled→Disabled`, `Enabling→Enabling`, `Running→Running`/`RunningTokenVisible`/`CustomPort`/`EmptyVaultName`, `Stopping→Stopping`, `Regenerating→Regenerating`, `ErrorPort→ErrorPort`, `TokenVisible→RunningTokenVisible`, `CopyToast` exercised via interaction in `Running` story (story play function asserting Notice mock fired).

No new global decorators required; the existing Obsidian theme decorator + `.jim-root` wrapper are sufficient.

## Back-link

- [`./feature.md`](./feature.md)
