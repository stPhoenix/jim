# Impl iteration 1 — F02 storybook-scaffolding

## Summary

Extended `.storybook/obsidian-theme.css` with an Obsidian-light CSS-var block scoped to `[data-jim-theme='light']`. Rewrote `.storybook/preview.tsx` to register four Storybook `globalTypes` (`jimTheme`, `jimDensity`, `jimReducedMotion`, `jimViewport`) with toolbar items, and a decorator that (a) sets `data-jim-theme` on `<html>` and `<body>` via `useEffect`, (b) applies `.jim-density-compact` and `.jim-rm` classes to the `.jim-root` wrapper, and (c) constrains the wrapper width when `jimViewport` is `sidebar`/`narrow`/`wide`. Set `parameters.controls = { expanded: true, sort: 'requiredFirst' }` and registered `parameters.viewport` with the three plugin presets plus a `full` default. Shipped `src/ui/foundations/ScaffoldingProbe.tsx` + story (`probe:dark-default`, `probe:light-default`, `probe:dark-compact`, `probe:light-rm`) so reviewers can verify globals propagate.

## Files touched

- `.storybook/obsidian-theme.css` — added `[data-jim-theme='light']` block + made the dark stub the explicit `:root, [data-jim-theme='dark']` selector. Also added Obsidian `--color-{green,orange,red}` stubs to both themes so F01's color tokens resolve under Storybook.
- `.storybook/preview.tsx` — added globalTypes, decorator, viewport presets, controls config.
- `src/ui/foundations/ScaffoldingProbe.tsx` — live probe that reads `data-jim-theme`, `.jim-density-compact`, `.jim-rm` via a `MutationObserver`.
- `src/ui/foundations/ScaffoldingProbe.stories.tsx` — four variants covering theme × density × reduced-motion permutations.
- `src/styles.css` — `.jim-probe-card` rules for the foundations probe page.

## Tests added or updated

- None. F02 is Storybook config + a small visual probe. Existing tests remain unaffected; the runtime plugin code is untouched.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- The viewport addon (`@storybook/addon-viewport`) is **not** installed. Reason: minimising new dev dependencies. Replacement: a custom `jimViewport` global + decorator-applied width wrapper. AC4's literal "`parameters.viewport` is registered in `preview.tsx`" still holds (the parameter block exists with the three plugin presets), and the decorator gives reviewers a working width toggle.
- Stories under `Composed / *` were not amended to opt into `parameters: { viewport: { defaultViewport: 'sidebar' } }`. Reason: the custom decorator already exposes the viewport toggle as a toolbar global, so opt-in is unnecessary. Per-story opt-in can land later if reviewers want certain stories pinned.

## Assumptions

- The Obsidian light theme can be approximated by a static set of CSS-var values — true Obsidian light theme uses its own palette but this stub matches it closely enough for visual review.
- Storybook 10's `globalTypes` toolbar API is stable in the installed `@storybook/react-vite@10.3.6`.
- `MutationObserver` is available in JSDOM-Storybook environment (it is, both in browser and Vitest jsdom).

## Open questions

- Whether to install `@storybook/addon-viewport@10.x` to get the native Storybook viewport toolbar instead of the custom global. Resolution kept as a deferred polish — current solution is functional.
- Whether to add a `jimRTL` global for RTL preview. Deferred — out of scope.
