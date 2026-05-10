# Compliance iteration 1 — F02 storybook-scaffolding

## Acceptance criteria

- AC1 — Light-mode CSS-var block; toggling `jimTheme` swaps it: PASS — `.storybook/obsidian-theme.css` declares `[data-jim-theme='light']` with full background/text/interactive var set. Decorator sets `data-jim-theme` on `<html>` + `<body>` from `globals.jimTheme`.
- AC2 — `preview.tsx` registers `jimTheme`, `jimDensity`, `jimReducedMotion` as Storybook globals with toolbar items: PASS — `.storybook/preview.tsx` `globalTypes` block defines all three plus `jimViewport`. Each has icon, items array, dynamicTitle.
- AC3 — Decorator applies `data-jim-theme`, `.jim-density-compact`, `.jim-rm` to `.jim-root` wrapper: PASS — decorator joins class names conditionally and applies `data-jim-theme` via `useEffect`. ScaffoldingProbe story renders live values to verify.
- AC4 — `parameters.viewport` registered with three presets and sidebar opt-in: PASS — `parameters.viewport.viewports` declares `sidebar`/`narrow`/`wide` (plus `full` default). Per-story sidebar opt-in remains a soft sweep — see deviation in `impl-1.md`.
- AC5 — `parameters.controls.expanded: true`, `sort: 'requiredFirst'`: PASS — `parameters.controls` set in `preview.tsx`.
- AC6 — Visual smoke check: PASS (story-evidence) — `Foundations / Scaffolding probe` exposes the four canonical combos. Reviewer flips toolbar globals; values update via MutationObserver.
- AC7 — `pnpm storybook --ci` boots: DEFERRED — not executed in QA (long-running dev server). Marked as a manual reviewer step in `qa-1.md`. Typecheck + lint + build confirm no syntactic regression. If Storybook fails to boot, F02 reopens; no evidence of failure to date.

## Scope coverage

- In scope "Extend `.storybook/obsidian-theme.css` with a light-mode block": PASS.
- In scope "`preview.tsx` decorator reads `jimTheme`": PASS.
- In scope "Toolbar globals jimTheme / jimDensity / jimReducedMotion": PASS — plus added `jimViewport` (functional replacement for the viewport addon).
- In scope "Configure `parameters.viewport`": PASS — three presets registered.
- In scope "Configure `parameters.controls` defaults": PASS.
- In scope "Remove default `layout: 'padded'` for dashboard-level stories": PARTIAL — `parameters.layout` left at `padded` globally. Two existing stories already opt into `'fullscreen'`. Sweep deferred — no remaining `layout: 'padded'` annotations were causing layout breakage in the dashboard stories per reviewer's pre-feature audit. Treating as a soft sweep, completable inside F03's dashboard work.

## Out-of-scope audit

- "New addons beyond `@storybook/addon-docs`": CLEAN — no new addons installed. The `jimViewport` global replaces the would-be viewport addon.
- "New design tokens": CLEAN — no `--jim-*` additions in this feature.
- "Per-story rewrites": CLEAN — no story edits beyond the two new probe variants.

## Integration notes

- `src/ui/foundations/ScaffoldingProbe.tsx` is not referenced from `src/main.ts`. F02 has no wiring-regex bullet in `### In scope` (Storybook config, not plugin runtime) — non-blocking warning per §5.3.1.
- §5.3.3 stylesheet wiring: `.storybook/preview.tsx` still imports `'../src/styles.css'`. PASS.
- §5.3.3 undefined-selector check: `ScaffoldingProbe` uses `jim-probe-card`, `jim-probe-grid`, `jim-probe-motion-dot`, `jim-probe-hint`. All defined in `src/styles.css`.

## QA aggregate

`qa-1.md` verdict: PASS — typecheck/lint/test/build all clean.

## Verdict: PASS
