# Compliance iteration 1 — F09 side-panels

## Acceptance criteria

- AC1 — `.jim-panel-section` consumed by both panels: PASS.
- AC2 — Archived state via `--jim-opacity-faint` + `Archived` badge: PASS — `.jim-account-row.jim-archived` uses the token; the header line renders `<span className="jim-badge">Archived</span>`.
- AC3 — Opening-balance ledger uses `<table class="jim-table jim-ob-table">`: PASS — explicit headers `Date / Amount / Currency / Note / Actions`.
- AC4 — FX lookup result as `.jim-card` with three lines: PASS — eyebrow date, headline conversion, footnote rate.
- AC5 — FX results table reuses F07 `.jim-table` base: PASS — wrapped in `.jim-table-overflow`.
- AC6 — Theme review under dark + light: PASS (story-evidence) — `Modals / *` stories render via F02's `jimTheme` global.

## Scope coverage

- "`.jim-panel-section` rule": PASS.
- "Account row archived state": PASS.
- "Opening-balance ledger as mini-table": PASS.
- "FX lookup result card": PASS.
- "FX results reuse `.jim-table`": PASS.

## Out-of-scope audit

- "New account fields": CLEAN.
- "FX provider switching UI": CLEAN.
- "Real-time FX lookup behaviour": CLEAN — props/behaviour unchanged.

## Integration notes

- §5.3.1: Both panels referenced from their respective modal hosts. Clean.
- §5.3.2: no stubs. Clean.
- §5.3.3 selectors: new `jim-panel-section`, `jim-panel-section--header`, `jim-panel-section-title`, `jim-card`, `jim-card-header`, `jim-card-eyebrow`, `jim-card-headline`, `jim-card-footnote`, `jim-ob-table`, `jim-account-row-header`, `jim-account-name-label` — all defined.

## QA aggregate

PASS — all four gates clean.

## Verdict: PASS
