# UI — F02 Bulk-edit modal

## Layout

Primary screen — bulk-edit modal (mounted via Obsidian `Modal`, React root inside):

```
┌───────────────────────────────────────────────────────────────┐
│  Bulk edit                                              [✕]   │
├───────────────────────────────────────────────────────────────┤
│  Editing 5 transactions (2 in paired transfers)               │
│                                                               │
│  Category         [— no change —                       ▾ ]    │
│                                                               │
│  Account          [— no change —                       ▾ ]    │
│   ⚠ 2 of the selected rows are paired transfers.              │
│     Changing their account would break the pair.              │
│     ◉ Unlink affected pairs and apply                         │
│     ○ Skip these rows                                         │
│                                                               │
│  Type             ◉ — no change —                             │
│                   ○ ↗  Income                                 │
│                   ○ ↘  Expense                                │
│                                                               │
├───────────────────────────────────────────────────────────────┤
│                                  [ Cancel ]  [ Save ]         │
└───────────────────────────────────────────────────────────────┘
```

Variant — no paired conflicts, all sentinels (Save disabled):

```
┌───────────────────────────────────────────────────────────────┐
│  Bulk edit                                              [✕]   │
├───────────────────────────────────────────────────────────────┤
│  Editing 3 transactions                                       │
│                                                               │
│  Category         [— no change —                       ▾ ]    │
│  Account          [— no change —                       ▾ ]    │
│  Type             ◉ — no change —                             │
│                   ○ ↗  Income                                 │
│                   ○ ↘  Expense                                │
│                                                               │
├───────────────────────────────────────────────────────────────┤
│                                  [ Cancel ]  [ Save · — ]     │
└───────────────────────────────────────────────────────────────┘
```

Trigger surface — bulk-action bar inside `TxnTable.tsx` (the new button is the only visual addition in F03, shown here for reference):

```
[ 5 selected ] [ Clear ]                       [ Bulk edit ] [ Delete ]
```

## State machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle: All sentinels, Save disabled
    Idle --> Dirty: any field set to non-sentinel
    Dirty --> Idle: all fields reverted to sentinel
    Dirty --> DirtyConflict: account or type changed AND pairedConflictsByField[field]==true
    DirtyConflict --> Dirty: user reverts conflicting field
    Dirty --> Submitting: Save clicked, schema valid
    DirtyConflict --> Submitting: Save clicked, fallback chosen, schema valid
    Submitting --> [*]: onSubmit resolved (modal closes)
    Submitting --> Dirty: onSubmit rejected (stay open, surface error)
    Idle --> [*]: Cancel / Esc
    Dirty --> [*]: Cancel / Esc
    DirtyConflict --> [*]: Cancel / Esc
```

## Event flow

1. **Open** — parent (F03) constructs `BulkEditModal` with `{count, pairedCount, categories, accounts, pairedConflictsByField, onSubmit, onCancel}` and calls `.open()`. Modal mounts a React root → `BulkEditForm` renders in **Idle**.
2. **Change field** — user picks a non-sentinel option. `useState` updates the local form values. If the field is `account` or `type` and `pairedConflictsByField[field]` is true, the warning block + fallback radios render → **DirtyConflict**. Otherwise → **Dirty**.
3. **Revert to sentinel** — user picks "— no change —" again. If all fields are sentinel → **Idle** (Save disabled).
4. **Choose fallback** — user picks "Unlink affected pairs and apply" or "Skip these rows" radio. Stored alongside the form values; default selection is "Unlink and apply".
5. **Submit** — user clicks Save (or presses Enter inside any field). `bulkEditFormSchema.safeParse(values)` runs. On failure: surface per-field error, stay in current state. On success → **Submitting**; parent's `onSubmit(values, conflictResolution)` awaited.
6. **Submit resolve** — `onSubmit` resolved → form closes (parent calls `modal.close()` after refresh/Notice). Cancel button + Esc → `onCancel()` regardless of state.

## Component mapping

| Block in layout | React component | Notes |
|---|---|---|
| Modal chrome (title, close, Esc) | Obsidian `Modal` (host) | Mirror `src/ui/modals/TxnEditModal.ts` |
| Form body | new `BulkEditForm` (React) | Mounted into modal.contentEl via React 18 `createRoot` |
| `Field` row (label + child + helper + error) | reuse existing `Field` from `src/ui/modals/TxnEditForm.tsx` (extract to a shared `src/ui/modals/Field.tsx` if not already shared) | One Field per row |
| Category dropdown | `<select>` (HTML) | Source list = `categories` prop |
| Account dropdown | `<select>` (HTML) | Source list = `accounts` prop |
| Type tri-state | `<fieldset role="radiogroup">` with `<input type="radio">` × 3 | Icons via `lucide-react` `ArrowUpRight` / `ArrowDownRight` (matches `TxnTable.tsx` direction column — see [tech-stack.md "UI Layer"](../../../../standards/tech-stack.md)) |
| Conflict warning block | inline `<div>` with `lucide-react` `AlertTriangle` + two radios | Reuses `.jim-warn` class introduced in `TxnEditForm.tsx` |
| Footer buttons | `<button class="jim-primary" />` + `<button class="jim-tertiary" />` | Same idiom as `TxnEditForm.tsx:172` |

Styling per [code-style.md "Styling (Tailwind + Obsidian)"](../../../../standards/code-style.md) — utilities first, `.jim-root` scope, Obsidian CSS vars for chrome colours.

## Storybook

| component | story file | variants | mocks |
|---|---|---|---|
| `src/ui/modals/BulkEditForm.tsx` | `src/ui/modals/BulkEditForm.stories.tsx` | **Idle** (3 rows, 0 paired, all sentinels) · **Dirty-category-only** (3 rows, 0 paired, category set) · **Dirty-account-no-conflict** (3 rows, 0 paired, account set) · **DirtyConflict-account** (5 rows, 2 paired, account set, fallback default) · **DirtyConflict-type** (5 rows, 2 paired, type=Income, fallback default) · **DirtyConflict-both** (5 rows, 2 paired, account+type both set) · **AllPaired** (4 rows, 4 paired, type=Expense) · **Submitting** (Save click pending; onSubmit returns deferred Promise) · **SchemaError** (forced parse fail via invalid initial state for negative testing) | Inline `mockCategories: readonly string[]` (≥ 5 names incl. "Groceries", "Salary", "Uncategorized") · Inline `mockAccounts: readonly {id; name}[]` (≥ 3 non-archived) · `pairedConflictsByField` toggled per variant · `onSubmit` returns `Promise.resolve()` (or `new Promise(() => {})` for **Submitting**) · `onCancel: action('cancel')` |

Every state in the State machine maps to ≥ 1 variant:

| State | Variant(s) covering it |
|---|---|
| Idle | Idle |
| Dirty | Dirty-category-only, Dirty-account-no-conflict |
| DirtyConflict | DirtyConflict-account, DirtyConflict-type, DirtyConflict-both, AllPaired |
| Submitting | Submitting |
| (terminal Cancel/Close) | exercised via Idle + Cancel button action |

Decorators required: `.jim-root` wrapper (project convention, already used by other modal stories). No new globals.

## Back-link

[../bulk-edit-modal/feature.md](./feature.md)
