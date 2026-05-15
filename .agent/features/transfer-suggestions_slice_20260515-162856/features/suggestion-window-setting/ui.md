# F02 — UI: Suggestion-window setting

## Layout

The new field sits inside the existing settings tab below the FX block (or in the "Imports" group — implementer to confirm by inspecting the existing tree).

```
┌─ Settings ──────────────────────────────────────────────────────────────┐
│ ...existing settings groups...                                          │
│                                                                         │
│ ▌ Transfers                                                             │
│                                                                         │
│   Transfer suggestion window (days)        ┌──────┐                     │
│   Maximum days between two CSV rows for    │  5   │                     │
│   them to be suggested as a transfer pair. └──────┘                     │
│   Set to 0 to disable suggestions.                                      │
│                                                                         │
│ ...                                                                     │
└─────────────────────────────────────────────────────────────────────────┘
```

## State machine

```
stateDiagram-v2
    [*] --> Idle
    Idle --> Editing : user focuses field
    Editing --> Validating : user blurs or presses Enter
    Validating --> Persisted : value parses + in range
    Validating --> Reverted : value invalid (NaN, <0, >30, non-int)
    Persisted --> Idle
    Reverted --> Idle : show Notice with valid range
```

## Event flow

1. User focuses input → component enters `Editing`.
2. User edits value, then blurs / presses Enter → component enters `Validating`.
3. Zod schema runs `z.coerce.number().int().min(0).max(30)`.
   - Pass → write to settings store action → store persists to `settings` k/v → component returns to `Idle` showing the new value.
   - Fail → component re-renders the previously persisted value, fires `new Notice("Window must be an integer between 0 and 30.")`, returns to `Idle`.

## Component mapping

- Settings tab tree: lives inside the existing settings React subtree mounted from `PluginSettingTab` per [tech-stack.md › Platform APIs](../../../../standards/tech-stack.md) and [project-structure.md › src/ui](../../../../standards/project-structure.md).
- Field component: new `SuggestionWindowField.tsx` colocated under [src/ui/](../../../../../src/ui/) following existing settings-field pattern; uses Tailwind utilities scoped under `.jim-root` per [code-style.md › Styling](../../../../standards/code-style.md).
- Validation schema: shared Zod schema imported from `src/ui/settings/schemas.ts` (or wherever existing settings schemas live — implementer to confirm) per [code-style.md › Zod](../../../../standards/code-style.md).

## Storybook

| component | story file | variants | mocks |
|-----------|-----------|----------|-------|
| `src/ui/SuggestionWindowField.tsx` | `src/ui/SuggestionWindowField.stories.tsx` | `idle-default-5`, `idle-zero`, `idle-max-30`, `editing-focus`, `validating-out-of-range`, `validating-non-integer`, `persisted-after-change`, `reverted-after-invalid` | Inline fake store with mutable value; mock Obsidian `Notice` (reuse mock from `src/ui/ImportWorkflow.stories.tsx`). |

Every state in the State machine (`Idle`, `Editing`, `Validating`, `Persisted`, `Reverted`) is covered by ≥ 1 variant above. No new decorators required.

## Back-link

[feature.md](./feature.md)
