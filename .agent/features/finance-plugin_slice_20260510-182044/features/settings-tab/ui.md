# F28 — Settings tab — UI

## Layout

```
Settings → Community plugins → Jim
┌──────────────────────────────────────────────────────────────────┐
│ Jim — Personal Finance                                           │
│                                                                   │
│ Main currency           [ USD ▾ ]                                │
│ Soft-delete retention   [ 30 ] days                              │
│ FX provider             Frankfurter (read-only)                  │
│ DB path                 .jim/finance/db.sqlite (read-only)       │
│                                                                   │
│ FX rates                                                         │
│   Re-fetch missing FX rates           [ Re-fetch ]               │
│   Open FX rate inspector              [ Open ]                   │
│                                                                   │
│ Accounts                                                         │
│   Manage accounts                     [ Open ]                   │
│                                                                   │
│ Sample CSV                                                       │
│   Download a sample CSV               [ Download ]               │
│                                                                   │
│ Maintenance                                                      │
│   Run retention sweep now             [ Run ]                    │
└──────────────────────────────────────────────────────────────────┘

Currency change feedback
┌──────────────────────────────────────────────┐
│ Main currency changed to EUR.                 │
│ Fetching missing FX rates… 12 / 38            │
└──────────────────────────────────────────────┘
```

## State machine

```
[loaded] --change retention days--> [persisting-setting]
[persisting-setting] --done--> [loaded]
[loaded] --change main currency--> [persisting-currency]
[persisting-currency] --done--> [backfilling-fx]
[backfilling-fx] --done all--> [loaded]
[backfilling-fx] --done partial--> [loaded-with-pending]
[loaded-with-pending] --user retries--> [backfilling-fx]
[loaded] --click Re-fetch--> [backfilling-fx]
[loaded] --click Run sweep--> [sweeping]
[sweeping] --done--> [loaded]
```

"Manage accounts" delegates to [F27](../account-mgmt-modal/feature.md); "Download sample CSV" delegates to [F05](../sample-csv-download/feature.md). Those flows own their own state.

## Event flow

1. Tab mounts, reads current settings from `settings` table + `loadData()` mirror.
2. Each control change writes the setting.
3. Currency change additionally triggers a backfill request after persistence.
4. Re-fetch button delegates to [F14](../fx-backfill/feature.md).
5. Manage accounts → [F27](../account-mgmt-modal/feature.md). Download → [F05](../sample-csv-download/feature.md). Run sweep → [F17](../retention-sweep/feature.md).

## Component mapping

| Block             | Implementation                                               | Source                                                                             |
| ----------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Setting rows      | `new Setting(containerEl).addDropdown / addText / addButton` | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Currency dropdown | `addDropdown` populated with ISO 4217 majors                 | same                                                                               |
| Retention input   | `addText` with numeric validation                            | same                                                                               |
| Status feedback   | `Notice` via [F02](../logging/feature.md)                    | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |

## Storybook

| component                              | story file                     | variants                                                                                                   | mocks                             |
| -------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------- | --------------------------------- |
| `src/ui/settings/JimSettingTab.tsx`    | `JimSettingTab.stories.tsx`    | `loaded`, `persisting-setting`, `persisting-currency`, `backfilling-fx`, `loaded-with-pending`, `sweeping` | injected settings + adapter mocks |
| `src/ui/settings/MainCurrencyRow.tsx`  | `MainCurrencyRow.stories.tsx`  | `idle`, `persisting-currency`, `backfilling-fx`, `loaded-with-pending`                                     | injected fx mock                  |
| `src/ui/settings/RetentionDaysRow.tsx` | `RetentionDaysRow.stories.tsx` | `idle`, `validation-error`, `persisting`                                                                   | none                              |
| `src/ui/settings/RunSweepRow.tsx`      | `RunSweepRow.stories.tsx`      | `idle`, `sweeping`, `done-zero`, `done-some`                                                               | sweep mock                        |

Stories use the Obsidian theme decorator. Reuse `modal-host` from [F24](../txn-edit-modal/ui.md) for sub-flows that delegate to other modals.

## Back-link

[← feature.md](./feature.md)
