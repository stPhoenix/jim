# F13 — CSV import — UI

## Layout

```
FinanceView header
┌────────────────────────────────────────────────────────────────────┐
│ Filters … (F19)                              [⤓ Import CSV]        │
└────────────────────────────────────────────────────────────────────┘

During import — Obsidian status bar
┌────────────────────────────────────────────┐
│ Jim: importing… 3,452 / 10,000 rows        │
└────────────────────────────────────────────┘

Validation failure — Notice
┌──────────────────────────────────────────────────────────────────┐
│ Import failed — 3 rows invalid:                                  │
│   row 14: amount = "1,234.56" (thousands separator forbidden)    │
│   row 27: currency = "usd" (must be ISO 4217 uppercase)          │
│   row 88: date = "2099-13-40" (invalid date)                     │
│ See log for full report.                                         │
└──────────────────────────────────────────────────────────────────┘
```

## State machine

```
[idle] --click Import--> [picking-file]
[picking-file] --file selected--> [parsing]
[picking-file] --cancel--> [idle]
[parsing] --any row invalid--> [error]
[parsing] --all rows valid--> [persisting]
[persisting] --commit ok--> [importing-fx]
[importing-fx] --backfill done--> [success]
[importing-fx] --backfill partial--> [success-with-pending]
[error] --notice dismissed--> [idle]
[success] --notice dismissed--> [idle]
[success-with-pending] --notice dismissed--> [idle]
```

## Event flow

1. User clicks `Import CSV`.
2. Obsidian file picker opens; user selects a `.csv` file.
3. Plugin reads file as UTF-8 text, parses with papaparse.
4. Each row validated through `csvRowSchema`. On failure → Notice + log + abort.
5. Distinct `account` values → `createAccount` for any missing.
6. Dedup: strong key first, fallback hash second; existing rows enriched where possible.
7. Insert remaining new rows in one transaction.
8. Hand union of `(date, original_currency)` to [F14 fx-backfill](../fx-backfill/feature.md).
9. Final Notice reports counts.

## Component mapping

| Block         | Implementation                                           | Source                                                                             |
| ------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Import button | React button in dashboard header                         | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| File picker   | Obsidian platform file picker (HTML `<input type=file>`) | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Status bar    | `plugin.addStatusBarItem()`                              | same                                                                               |
| Notices       | `Notice` via [F02 notify](../logging/feature.md)         | same                                                                               |

## Storybook

| component                                     | story file                             | variants                                                                                                               | mocks                                                              |
| --------------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `src/ui/finance/ImportCsvButton.tsx`          | `ImportCsvButton.stories.tsx`          | `idle`, `picking-file`, `parsing` (disabled with progress), `error` (last-error tooltip), `success` (post-Notice idle) | fake `vault` and CSV blobs in `src/ui/chat/__stories__/mocks/csv/` |
| `src/ui/finance/ImportProgressStatusBar.tsx`  | `ImportProgressStatusBar.stories.tsx`  | `parsing`, `persisting`, `importing-fx`, `success-with-pending`                                                        | none                                                               |
| `src/ui/finance/ImportErrorNoticeContent.tsx` | `ImportErrorNoticeContent.stories.tsx` | `single-error`, `multi-error-truncated`                                                                                | static error fixtures                                              |

Stories use the Obsidian theme decorator from `.storybook/preview.ts`. Add a new `vault-mock` decorator that injects a fake `Vault.adapter` so progress / file-pick paths render without Obsidian.

## Back-link

[← feature.md](./feature.md)
