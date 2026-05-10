# F05 — Sample CSV download

## Purpose

Expose a "Download sample CSV" action in settings that writes the bundled sample asset into the user's vault. Helps new users see the exact column layout. Covers [FR-01](../../context.md#import).

## Scope

In scope:

- Settings row with label, description, and "Download" button.
- Default destination `<vault>/.jim/finance/sample.csv`; user can change vault path via Obsidian file-pick prompt.
- Overwrite confirmation if target exists.
- Success / failure surfaced via `notify(...)` from F02.

Out of scope:

- Editing the sample.
- Generating a sample from current data (CSV export is out of scope per [context.md — Out of scope](../../context.md#out-of-scope)).

## Acceptance criteria

1. Clicking "Download sample CSV" without an existing target writes the bundled sample CSV to `<vault>/.jim/finance/sample.csv` and shows a success Notice.
2. If the file already exists, the button prompts for overwrite; "No" aborts; "Yes" overwrites and notifies.
3. The downloaded sample matches the bundled asset byte-for-byte.
4. Importing the downloaded sample via [F13](../csv-import/feature.md) succeeds with no validation errors.

## Dependencies

- [F01 — plugin-foundation](../plugin-foundation/feature.md) (settings tab shell).
- [F04 — csv-schema](../csv-schema/feature.md) (sample asset and round-trip parsability).
- [F02 — logging](../logging/feature.md) (notify helper).

## Implementation notes

- Vault binary write rule per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns).
- Settings tab patterns per [tech-stack.md — Platform APIs](../../../../standards/tech-stack.md#platform-apis).
- Storage path per [tech-stack.md — Storage Layout](../../../../standards/tech-stack.md#storage-layout).

## Open questions

- None feature-specific.
