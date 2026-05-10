# F05 — Sample CSV download — UI

## Layout

```
Settings → Community plugins → Jim
┌──────────────────────────────────────────────────────────────────┐
│ Sample CSV                                                       │
│ Download a sample CSV with the exact required columns.           │
│                                       [   Download   ]           │
└──────────────────────────────────────────────────────────────────┘
```

## State machine

```
[idle] --click Download, no existing file--> [writing]
[idle] --click Download, file exists--> [confirm-overwrite]
[confirm-overwrite] --Yes--> [writing]
[confirm-overwrite] --No--> [idle]
[writing] --writeBinary ok--> [success]
[writing] --writeBinary err--> [error]
[success] --notice dismissed--> [idle]
[error] --notice dismissed--> [idle]
```

## Event flow

1. User clicks `Download` button.
2. Plugin checks `<vault>/.jim/finance/sample.csv` existence via `Vault.adapter.exists`.
3. If present → confirm overwrite via Obsidian modal.
4. Load bundled asset bytes; `vault.adapter.writeBinary(path, bytes)`.
5. `notify('Sample CSV saved to .jim/finance/sample.csv', 'info')` on success or `notify('...', 'error')` on failure.

## Component mapping

| Block            | Implementation                          | Source                                                                             |
| ---------------- | --------------------------------------- | ---------------------------------------------------------------------------------- |
| Settings row     | `new Setting(containerEl).addButton(…)` | [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis) |
| Overwrite prompt | Obsidian `Modal` subclass               | [tech-stack.md — UI Layer](../../../../standards/tech-stack.md#ui-layer)           |
| Notices          | `Notice` via `notify` helper            | [F02 logging](../logging/feature.md)                                               |

## Storybook

| component                                   | story file                          | variants                                                                                                  | mocks                                                                  |
| ------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `src/ui/settings/SampleCsvRow.tsx`          | `SampleCsvRow.stories.tsx`          | `idle`, `writing` (button disabled with spinner), `success` (post-Notice idle), `error` (post-error idle) | none — uses fake `vault.adapter` from `src/ui/chat/__stories__/mocks/` |
| `src/ui/settings/OverwriteConfirmModal.tsx` | `OverwriteConfirmModal.stories.tsx` | `confirm-overwrite`                                                                                       | none                                                                   |

Stories use the Obsidian theme decorator from `.storybook/preview.ts`. No new globals.

## Back-link

[← feature.md](./feature.md)
