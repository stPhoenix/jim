# Impl iteration 1 — F09 side-panels

## Summary

Shared `.jim-panel-section` rhythm applied to `AccountMgmtPanel` and `FxInspectorPanel`. Account rows now have a header row showing the account name + an `Archived` badge when applicable, the archived treatment fades the row + strikes the name. Opening-balance ledger renders as a `<table className="jim-table jim-ob-table">` with explicit `Date / Amount / Currency / Note / Actions` columns instead of a four-cell grid. FX inspector groups Filters / Cached rates / Manual lookup into discrete `.jim-panel-section` blocks; the lookup result becomes a `.jim-card` with eyebrow date, badge source tag, headline conversion line, and footnote rate. Action clusters use `.jim-action-cluster` across both panels.

## Files touched

- `src/ui/modals/AccountMgmtPanel.tsx` — wrap header in `.jim-panel-section--header`; row header line + `Archived` badge; opening-balance ledger as a `.jim-table`.
- `src/ui/modals/FxInspectorPanel.tsx` — three `.jim-panel-section` blocks; `.jim-table` for cached rates with `.jim-table-overflow`; `.jim-card` for lookup result with header eyebrow + badge.
- `src/styles.css` — new `.jim-panel-section`, `.jim-panel-section--header`, `.jim-panel-section-title`, `.jim-card`, `.jim-card-header`, `.jim-card-eyebrow`, `.jim-card-headline`, `.jim-card-footnote`; tokenised `.jim-account-row` + archived strike-through; updated `.jim-ob-ledger` layout; `.jim-ob-table` modifier.
- 2 stories updated (`AccountMgmtPanel.stories.tsx` — 3 variants; `FxInspectorPanel.stories.tsx` — 5 variants including narrow viewport, lookup-error via pending converter, no-rates).

## Tests added or updated

- None.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- The "archived collapsible section" remains deferred per F09 open question.
- The `accounts:add-form-open` / `accounts:edit-form-open` variants from F09 ui.md are not separate stories — the panel embeds the form inline (no modal toggle), so all variants are exercised through the single `accounts:few` / `accounts:with-archived` views.

## Assumptions

- Fake adapter typings in stories cover only the methods the component calls.
- `.jim-table` styling from F07 cascades correctly to `.jim-ob-table` and `.jim-fx-table`.

## Open questions

- Whether `.jim-card` belongs in F01 (as a primitive) rather than F09. Left in F09 per its self-handling note in the verification.
