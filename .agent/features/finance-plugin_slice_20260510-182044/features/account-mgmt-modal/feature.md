# F27 — Account management modal

## Purpose

Modal launched from settings to list, rename, color, archive accounts, and edit each account's opening-balance ledger. Covers UI side of [FR-18 / FR-19 / FR-20 / FR-21](../../context.md#accounts).

## Scope

In scope:

- Modal listing all accounts (toggle to include archived).
- Inline rename, color picker, primary-currency selector (ISO 4217), archive / unarchive buttons.
- Per-account opening balances panel: list, add, edit, delete entries (date, amount, currency, note). Default `currency` for a new entry = account's `primary_currency`.
- Save / cancel per account row; bulk close discards unsaved drafts after confirmation.

Out of scope:

- Account creation from this modal — accounts are auto-created on CSV import per [FR-08](../../context.md#import). (User can rename "default" name afterwards here.)
- Merging accounts (not in v1).

## Acceptance criteria

1. Opening the modal lists all non-archived accounts; toggle reveals archived ones.
2. Renaming an account persists and reflects in dashboard widgets after save.
3. Setting a color updates `chartTheme` lookup so subsequent renders show the new color.
4. Archiving removes the account from default selectors; toggling unarchive restores it.
5. Adding an opening-balance entry persists, sorted ascending by date in the list.
6. Editing an entry persists; deleting prompts confirmation.
7. Closing the modal with unsaved drafts prompts confirm.

## Dependencies

- [F06 — accounts-adapter](../accounts-adapter/feature.md)
- [F07 — opening-balances](../opening-balances/feature.md)

## Implementation notes

- Modal lifecycle per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).
- Color picker output stored as Obsidian-compatible CSS color string per [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian).

## Open questions

- None. OQ-01 resolved → any currency. OQ-04 resolved → configurable `primary_currency` column on accounts (used as default for opening-balance entries and per-account fallback display).
