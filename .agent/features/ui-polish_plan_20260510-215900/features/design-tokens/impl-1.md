# Impl iteration 1 — F01 design-tokens

## Summary

Added the `.jim-root`-scoped CSS-var token catalogue (spacing, radius, type ramp, weight, motion, shadow, opacity, semantic colors with soft/faint tints, z-index) at the top of `src/styles.css`, including a one-screen comment catalogue. Migrated every magic hex / rgba / `color: white` in component rules to tokens. Replaced literal font sizes/spacings across plugin-scoped headings, labels, filter field, table headers, balance widget, badges, forms, chips, settings, and FX inspector. Added `:focus-visible` ring rule for every interactive surface, a `.jim-skeleton` utility with shimmer animation honoring `prefers-reduced-motion` plus the F02 `.jim-rm` global, and `tabular-nums` on `.jim-balance-amount`. Created `src/ui/foundations/DesignTokens.tsx` + Storybook story (`catalogue:default`, `:spacing`, `:colors`, `:type`, `:motion`, `:light`, `:dark`) to act as the foundation review surface.

## Files touched

- `src/styles.css` — token block, focus-visible, skeleton + reduced-motion, tokens-catalogue page rules, replaced every magic hex/rgba/`white` and the typography ramp in scoped headings/forms/tables/badges/settings.
- `src/ui/foundations/DesignTokens.tsx` — pure-presentation component listing every token group.
- `src/ui/foundations/DesignTokens.stories.tsx` — Storybook page with seven variants (default, spacing/colors/type/motion focus, light/dark backgrounds).

## Tests added or updated

- None. F01 is pure CSS + a presentational component. Visual review under the Storybook foundations page is the AC4–AC8 acceptance evidence; existing `vitest` tests cover behaviour unchanged by token swaps.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- `--jim-color-info` token added (not in scope's enumerated list but a natural complement to success/warning/danger and unblocks F11-style notice tones). One-line addition, no downstream churn.
- `.jim-rm` cooperative class added preemptively so F02's reduced-motion toolbar global has a hook to override. F01 scope only required the media-query path; this extra hook is a no-op until F02 sets the class.

## Assumptions

- `color-mix(in srgb, …)` is available in the Obsidian Electron runtime (Chromium 111+; Obsidian 1.5 ships Electron 25 ≈ Chromium 114).
- Soft tints derived as `color-mix(... 18%, transparent)` for badges and `5–6%` for whole-row tints reproduce the existing rgba values closely enough that no visual regression is expected.
- The Storybook `addon-docs` is sufficient for the foundations review; no new addons added.

## Open questions

- Whether to surface a token-diff snapshot somewhere in CI to catch unintended changes to the catalogue. Not in scope of F01 — leave to a follow-up if reviewers want it.
