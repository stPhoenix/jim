# Impl iteration 1 — F10 settings-import-cleanup

## Summary

`SettingsTabShell` adopts the form grammar from F08: title + helper header, sectioned via `.jim-panel-section` (`CSV import`, `Sample CSV`, `Accounts`, `Retention`, `FX`), action-cluster footer for FX tools, status row. `ImportWorkflow.stories.tsx` re-skinned: every `style={{...}}` literal removed and replaced with new `.jim-import-*` class rules in `src/styles.css` (stepper, result/validation/transfer-gate sections, summary grid, notice stack with `--info|--success|--warn|--error` tones, status bar). Skeleton sizing in `FinanceViewShell` and `BalanceWidget` moved to `.jim-skeleton--w-*`/`.jim-skeleton--h-*` utility classes. `DesignTokens` foundations page now uses `.jim-tok-{space,radius,font,motion,shadow,color}-*` per-token utility classes for visualisation. After the sweep `grep -nrE 'style=\{\{' src/ui` returns zero matches.

## Files touched

- `src/ui/SettingsTabShell.tsx` — `SettingsSection` helper; `.jim-panel-section` rhythm; helper text + form-title; action cluster for FX buttons.
- `src/ui/ImportWorkflow.stories.tsx` — inline styles gone; new class-based stepper/result/validation/transfer-gate/notice/status-bar; plus narrow-viewport + light-theme story variants.
- `src/ui/FinanceViewShell.tsx` — skeleton bars use `.jim-skeleton--w-*` + `--h-*`.
- `src/ui/widgets/BalanceWidget.tsx` — same skeleton class migration.
- `src/ui/foundations/DesignTokens.tsx` — per-token utility classes instead of inline dynamic styles.
- `src/styles.css` — `.jim-settings-section`, `.jim-settings-section-body`, per-token utility classes (spacing/radius/font/motion/shadow/color), skeleton width+height utilities, full `.jim-import-*` block.

## Tests added or updated

- None.

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- The `.jim-import-helper-paragraph` and per-summary helper classes are minor additions on top of the listed `.jim-import-*` set; they capture leftover inline `<p style={{...}}>` rules in the workflow story.

## Assumptions

- The per-token utility class explosion (~30 classes) is acceptable foundation overhead given the policy "no inline styles in src/ui".

## Open questions

- Whether `.jim-tok-color-*` background-only utilities are a precedent that the project would later regret. Out of scope of F10.
