# F03 UI — `CategoriesPanel`

## Layout

### Expanded — populated

```
┌─ .jim-root .jim-finance-root ────────────────────────────────────────────────┐
│  FilterBar (existing)                                                        │
│  ──────────────────────────────────────────────────────────────────────────  │
│                                                                              │
│  ┌─ section.jim-categories-panel ────────────────────────────────────────┐  │
│  │ ▾  Categories  (34)                          [+] Add ⏎                │  │
│  │     ────────────────────────────────────────────────────────────────  │  │
│  │    [ Groceries           ]  used: 312    [Save]  [Remove]             │  │
│  │    [ Restaurants         ]  used:  87    [Save]  [Remove]             │  │
│  │    [ Uncategorized       ]  used:   4    [Save]  (system)             │  │
│  │    [ Rent                ]  used:   0    [Save]  [Remove]             │  │
│  │    …                                                                  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
│  Dashboard widget grid (BalanceCard, Pies, Cashflow, TxnTable, Transfers)    │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Collapsed

```
┌─ section.jim-categories-panel ─────────────────────────────────────────────┐
│ ▸  Categories  (34)                                                       │
└────────────────────────────────────────────────────────────────────────────┘
```

### Add row — error state

```
┌─ section.jim-categories-panel ─────────────────────────────────────────────┐
│ ▾  Categories  (34)                              [Groceries       ] [Add] │
│                                                  ⚠ "Groceries" already    │
│                                                    exists.                │
└────────────────────────────────────────────────────────────────────────────┘
```

### Remove confirm — in-use

```
[ Restaurants         ]  used: 87    [Save]  ┌──────────────────────────────┐
                                              │ Reassign 87 transactions to  │
                                              │ Uncategorized and remove?    │
                                              │       [Cancel] [Reassign &  │
                                              │                  remove]    │
                                              └──────────────────────────────┘
```

### Remove confirm — unused

```
[ Rent                ]  used:  0    [Save]  ┌──────────────────────────────┐
                                              │ Remove "Rent"?               │
                                              │            [Cancel] [Remove] │
                                              └──────────────────────────────┘
```

## State machine

```mermaid
stateDiagram-v2
    [*] --> Collapsed
    Collapsed --> Expanded: toggle (click header / Enter)
    Expanded --> Collapsed: toggle
    Expanded --> Adding.Idle: focus Add input
    Adding.Idle --> Adding.Submitting: submit non-empty name
    Adding.Submitting --> Expanded: adapter.add ok → refresh
    Adding.Submitting --> Adding.Error: adapter.add throws (Duplicate/Validation)
    Adding.Error --> Adding.Idle: edit input
    Expanded --> Renaming: edit row input
    Renaming --> Renaming.Submitting: click Save
    Renaming.Submitting --> Expanded: adapter.rename ok → refresh + Notice
    Renaming.Submitting --> Renaming.Error: adapter.rename throws
    Renaming.Error --> Renaming: edit row input
    Expanded --> Removing.UnusedConfirm: click Remove (usage = 0)
    Expanded --> Removing.InUseConfirm: click Remove (usage > 0)
    Removing.UnusedConfirm --> Expanded: Cancel
    Removing.UnusedConfirm --> Removing.Submitting: Confirm
    Removing.InUseConfirm --> Expanded: Cancel
    Removing.InUseConfirm --> Removing.Submitting: Confirm
    Removing.Submitting --> Expanded: adapter.remove ok → refresh + Notice
    Removing.Submitting --> Removing.Error: adapter.remove throws
    Removing.Error --> Expanded: dismiss
```

Adjacency-list mirror (for non-Mermaid renderers):

- `Collapsed → Expanded` (toggle)
- `Expanded → Collapsed` (toggle)
- `Expanded → Adding.Idle` (focus input)
- `Adding.Idle → Adding.Submitting → {Expanded | Adding.Error}`
- `Expanded → Renaming → Renaming.Submitting → {Expanded | Renaming.Error}`
- `Expanded → Removing.{UnusedConfirm | InUseConfirm} → Removing.Submitting → {Expanded | Removing.Error}`

## Event flow

| User action                               | Component reaction                                  | State change                                |
|-------------------------------------------|------------------------------------------------------|---------------------------------------------|
| Click header / Press Enter on header      | Toggle `aria-expanded`; persist new flag via Zustand | `Collapsed ↔ Expanded`                      |
| Type in Add input                         | Local component state                                | `Adding.Idle` (no submission yet)           |
| Press Enter / click Add                   | Call `adapter.add(name)`                             | `Adding.Submitting` → `Expanded` or `.Error`|
| Type in a row's rename input              | Local component state per row                        | `Renaming`                                  |
| Click Save                                | Call `adapter.rename(old, new)`                      | `Renaming.Submitting` → `Expanded` or `.Error`, then parent `refresh()` |
| Click Remove (usage 0)                    | Open inline confirm                                   | `Removing.UnusedConfirm`                    |
| Click Remove (usage > 0)                  | Open inline confirm with reassign copy                | `Removing.InUseConfirm`                     |
| Confirm remove                            | Call `adapter.remove(name, { reassignToUncategorized: usage > 0 })` | `Removing.Submitting` → `Expanded` + `Notice` |
| Cancel remove                             | Close confirm                                         | `Expanded`                                  |
| External `refresh()` from parent          | Re-fetch list via adapter                             | Snapshot replaced                           |

## Component mapping

| Layout block                  | React component / file                                                 | Notes |
|-------------------------------|------------------------------------------------------------------------|-------|
| Section + collapsible header  | `CategoriesPanel` → `src/ui/widgets/CategoriesPanel.tsx`               | New. Owns collapse toggle, list rendering, parent `refresh` callback. Reads collapsed flag from a Zustand UI store. |
| Header chevron + count badge  | `lucide-react`: `ChevronDown` / `ChevronRight`; inline `<span>` count  | Match icon usage already established in [FilterBar](../../../../../../src/ui/dashboard/FilterBar.tsx). |
| Add row form                  | Internal `<AddCategoryForm>` inside `CategoriesPanel.tsx`              | One controlled input + button; inline error message slot. |
| Per-row controls              | Internal `<CategoryRow>` inside `CategoriesPanel.tsx`                  | Mirrors the `AccountRow` pattern in [AccountMgmtPanel.tsx](../../../../../../src/ui/modals/AccountMgmtPanel.tsx). |
| Inline confirm popovers       | Internal `<RemoveConfirm>` inside `CategoryRow`                        | Plain DOM; no portal — anchored next to the remove button. |
| Mount point                   | `FinanceViewBody.tsx` between `FilterBar` and `DashboardShell`         | New `<CategoriesPanel adapter={…} onChange={refresh} />` line. |
| Collapsed flag store          | `src/state/uiPrefsStore.ts` (new) or extension of existing UI store    | Zustand with `persist` middleware; key `jim.ui.categoriesPanel.collapsed`. See [Zustand standards](../../../../standards/code-style.md#zustand). |
| Notice on success             | Existing `Notice` adapter via the runtime `notify` helper              | See `src/adapters/notify.ts` (already imported by `main.ts`). |

Per [.agent/standards/tech-stack.md — UI Layer](../../../../standards/tech-stack.md), the stack is React 18 + Zustand + Tailwind + `lucide-react`; no new dependency needed.

## Storybook

| component                                  | story file                                              | variants                                                                                                                                                                          | mocks                                                                                  |
|--------------------------------------------|---------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|
| `src/ui/widgets/CategoriesPanel.tsx`       | `src/ui/widgets/CategoriesPanel.stories.tsx`            | `Collapsed`, `Expanded.Empty`, `Expanded.Populated`, `Adding.Idle`, `Adding.Error.Duplicate`, `Adding.Error.TooLong`, `Renaming`, `Renaming.Error`, `Removing.UnusedConfirm`, `Removing.InUseConfirm`, `Removing.Error`, `SystemRow.Highlighted`, `LargeList.200entries` (perf) | New fixture file: `src/testing/categoryAdapterFixtures.ts` exporting `FakeCategoriesAdapter` with deterministic seeds (empty, populated, system-row-only, in-use, large). |
| `src/ui/widgets/CategoryRow` (subcomponent)| same file (sub-stories or `CategoryRow.stories.tsx`)    | `Idle`, `SystemRow`, `Renaming`, `Renaming.Saving`, `Renaming.Error`, `Removing.UnusedConfirm`, `Removing.InUseConfirm`                                                           | Reuses `FakeCategoriesAdapter` rows.                                                   |

Every state in the [state machine](#state-machine) maps to at least one variant in the table above:

| State                    | Variant(s)                                       |
|--------------------------|--------------------------------------------------|
| `Collapsed`              | `Collapsed`                                      |
| `Expanded`               | `Expanded.Empty`, `Expanded.Populated`, `LargeList.200entries` |
| `Adding.Idle`            | `Adding.Idle`                                    |
| `Adding.Submitting`      | covered visually by `Adding.Idle` (button-disabled snapshot via interaction args) |
| `Adding.Error`           | `Adding.Error.Duplicate`, `Adding.Error.TooLong` |
| `Renaming`               | `Renaming`                                       |
| `Renaming.Submitting`    | `CategoryRow.Renaming.Saving` (sub-story)        |
| `Renaming.Error`         | `Renaming.Error`                                 |
| `Removing.UnusedConfirm` | `Removing.UnusedConfirm`                         |
| `Removing.InUseConfirm`  | `Removing.InUseConfirm`                          |
| `Removing.Submitting`    | covered by the confirm variants with button-disabled args |
| `Removing.Error`         | `Removing.Error`                                 |
| (System-row guard)       | `SystemRow.Highlighted` (also `CategoryRow.SystemRow`) |

New Storybook decorators: none required. Use the existing `.jim-root` decorator under [.storybook/preview.tsx](../../../../../../.storybook/preview.tsx). New fixture file lives at `src/testing/categoryAdapterFixtures.ts` per [project-structure](../../../../standards/project-structure.md).

## Back-link

- [./feature.md](./feature.md)
