# F01 — Plugin foundation — UI

## Layout

```
Obsidian window
┌────────────────────────────────────────────────────────────────────┐
│ Sidebar  │ Editor                          │ Right sidebar        │
│          │                                 │ ┌──────────────────┐ │
│          │                                 │ │ FinanceView host │ │
│ [💰]     │                                 │ │ (.jim-root)      │ │
│ ribbon   │                                 │ │                  │ │
│          │                                 │ │ (empty in F01)   │ │
│          │                                 │ └──────────────────┘ │
└────────────────────────────────────────────────────────────────────┘

Settings → Community plugins → Jim
┌────────────────────────────────────┐
│ Jim — Personal Finance             │
│ ────────────────────────────────── │
│ (placeholder; populated in F28)    │
└────────────────────────────────────┘
```

## State machine

UI-render states only (lifecycle hooks are not visual states):

```
[view:opening] --onOpen complete--> [view:open]
[view:open] --leaf re-opened with cached host--> [view:open]
```

`view:opening` renders the React suspense fallback while sql.js WASM lazy-loads (see [F03](../persistence/feature.md)). `view:open` renders the empty FinanceView host. The settings tab is independently mounted and renders a single placeholder section (`settings:idle`).

## Event flow

1. User clicks ribbon icon → `app.workspace.getRightLeaf().setViewState({ type: 'jim-finance' })`.
2. Obsidian instantiates `FinanceView` → `onOpen` mounts React root onto `containerEl.children[1]` with class `jim-root jim-finance-root`.
3. Empty React tree renders a single placeholder section.
4. User closes the leaf → `onClose` calls `root.unmount()`.

## Component mapping

| Block            | Implementation                                      | Source                                                                             |
| ---------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Plugin lifecycle | `class JimPlugin extends Plugin`                    | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Sidebar view     | `class FinanceView extends ItemView`                | same                                                                               |
| React host root  | `createRoot()` from `react-dom/client`              | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| Settings tab     | `class JimSettingTab extends PluginSettingTab`      | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Ribbon icon      | `addRibbonIcon('wallet', …)` (`lucide-react` token) | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |

## Storybook

| component                     | story file                     | variants                                                                              | mocks             |
| ----------------------------- | ------------------------------ | ------------------------------------------------------------------------------------- | ----------------- |
| `src/ui/FinanceViewShell.tsx` | `FinanceViewShell.stories.tsx` | `view:open` (empty host), `view:opening` (suspense fallback for F03 sql.js lazy load) | none — pure shell |
| `src/ui/SettingsTabShell.tsx` | `SettingsTabShell.stories.tsx` | `settings:idle` (placeholder section)                                                 | none              |

Stories use the existing Obsidian theme decorator from `.storybook/preview.ts`. No new globals required at this stage.

## Back-link

[← feature.md](./feature.md)
