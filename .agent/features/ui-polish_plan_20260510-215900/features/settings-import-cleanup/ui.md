# F10 — UI: Settings + Import workflow + final-gate

## Layout

```
SettingsTabShell:

+---------------------------------------------------------+
| Jim — Finance settings                                  |  ← .jim-form-title
| Configure currency, retention, and CSV import behaviour.|  ← .jim-form-helper
|---------------------------------------------------------|
| Main currency *      [EUR ▾]                            |
| Retention (days) *   [365]                              |
| Sample CSV           [Download sample]                  |
| FX retry             [Retry failed pairs]               |
| Logs                 .jim/logs/jim.log (rotated 1MB × 5) |
|---------------------------------------------------------|
| [Reset to defaults]                          [Save]     |
+---------------------------------------------------------+

Import workflow story canvas:

+---------------------------------------------------------+
| .jim-import-demo-wrapper                                |
|---------------------------------------------------------|
| .jim-import-stepper                                     |
|  Demo stage: [idle] [parsing] [success] [validation-error] [transfer-gate-error]
|---------------------------------------------------------|
| .jim-panel-section                                       |
|  CSV import                                              |
|  Pick a CSV file matching the documented schema…         |
|  [Import CSV]   [Download sample]                        |
|  > Preview sample CSV (collapsible)                     |
|                                                          |
| .jim-import-result (when stage=success)                  |
|   ✓ Import succeeded                                     |
|   Imported rows: 6                                       |
|   New accounts: 3 …                                      |
|                                                          |
| .jim-import-validation-error (stage=validation-error)    |
|   ✕ Import rejected — validation                        |
|   table: row | field | reason                            |
|                                                          |
| .jim-import-transfer-gate-error                          |
|   ⚠ Import rejected — transfer gate                      |
|   list: transfer_id — reason                             |
|                                                          |
| .jim-import-notice-stack (top-right, aria-live=polite)   |
|                                                          |
| .jim-import-status-bar (bottom)                          |
|   jim · Parsing CSV… 0/6 rows                            |
+---------------------------------------------------------+
```

## State machine

Settings:

```
idle ──(edit field)──▶ dirty
dirty ──(invalid)──▶ invalid
dirty ──(save)──▶ saving
saving ──(ok)──▶ idle
saving ──(err)──▶ dirty
```

Import workflow (story-only):

```
idle ──(pick file)──▶ parsing
parsing ──(ok)──▶ success
parsing ──(row errors)──▶ validation-error
parsing ──(pair errors)──▶ transfer-gate-error
{success, validation-error, transfer-gate-error} ──(pick file)──▶ parsing
```

## Event flow

Settings:

1. Mount; current settings load.
2. User edits → local state → zod validates on save.
3. Save persists via `loadData/saveData` (mirror) and `FinanceDb.settings` (source of truth).
4. Status line updates `Settings saved` for ~2s.

Import workflow (story):

1. Reviewer picks Demo stage from `Stepper`.
2. Story local state flips `stage`.
3. Each stage mounts its own section + emits a `Notice` and updates `StatusBar`.
4. All classes from `.jim-import-*` consume F01 tokens.

## Component mapping

- [`SettingsTabShell`](../../../../../src/ui/SettingsTabShell.tsx).
- [`ImportWorkflow.stories.tsx`](../../../../../src/ui/ImportWorkflow.stories.tsx) — story-only inline components (`Stepper`, `ImportPanel`, `ResultPanel`, `ValidationErrorPanel`, `TransferGatePanel`, `NoticeStack`, `StatusBar`).
- `.jim-import-*` rules added to [`src/styles.css`](../../../../../src/styles.css).
- No new component files unless reviewer prefers extracting `Stepper` etc. from the story into `src/ui/dev/` — out of scope for polish; keep colocated in the story file.

## Storybook

| component                                    | story file                            | variants                                                                                                                                                   | mocks                                                                                |
| -------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `SettingsTabShell`                           | `src/ui/SettingsTabShell.stories.tsx` | settings:idle, settings:dirty, settings:invalid-retention, settings:saving, settings:saved-banner                                                          | inline initial values; `fn()` for save                                               |
| Import workflow demo (story-local component) | `src/ui/ImportWorkflow.stories.tsx`   | workflow:idle, workflow:parsing, workflow:success, workflow:validation-error, workflow:transfer-gate-error, workflow:narrow-viewport, workflow:light-theme | inline fixtures (`SUCCESS_SUMMARY`, `ROW_ERRORS`, `TRANSFER_ERRORS`) already in file |

Every State-machine state has ≥ 1 variant. Decorator: shared `.jim-root`; F02 globals apply.

## Back-link

- [./feature.md](./feature.md)
