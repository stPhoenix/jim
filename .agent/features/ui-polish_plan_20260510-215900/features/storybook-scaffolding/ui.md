# F02 — UI: Storybook scaffolding

## Layout

Reviewable surface is the Storybook chrome itself.

```
+------------------------------------------------------------------+
| Storybook toolbar                                                |
| [Theme ▾ dark|light] [Density ▾ default|compact] [RM ▾ off|on]  |
| [Viewport ▾ sidebar (320) | narrow (480) | wide (960) | reset]  |
|------------------------------------------------------------------|
| Story canvas                                                     |
|                                                                  |
|   .jim-root[data-jim-theme="dark"]                               |
|   .jim-root.jim-density-compact                                  |
|   .jim-root.jim-rm                                               |
|                                                                  |
|   <Story />                                                      |
|                                                                  |
|------------------------------------------------------------------|
| Controls (expanded, requiredFirst)                               |
+------------------------------------------------------------------+
```

## State machine

```mermaid
stateDiagram-v2
  [*] --> default
  default --> theme-light: jimTheme=light
  theme-light --> default: jimTheme=dark
  default --> compact: jimDensity=compact
  compact --> default: jimDensity=default
  default --> reduced-motion: jimReducedMotion=on
  reduced-motion --> default: jimReducedMotion=off
  default --> viewport-sidebar: viewport=sidebar
  default --> viewport-narrow: viewport=narrow
  default --> viewport-wide: viewport=wide
```

State combinations are orthogonal; the matrix is dark/light × default/compact × off/on × 3 viewports = 24 cells. Reviewer is not asked to exhaust them — just to confirm each axis is independent.

## Event flow

1. Reviewer opens any story.
2. Decorator reads `globals.jimTheme` → assigns `data-jim-theme="dark"|"light"` on the wrapper.
3. CSS in `.storybook/obsidian-theme.css` resolves the matching var block.
4. Tokens defined in F01 (`--jim-color-success`, etc.) refer to Obsidian vars → recompute against the active theme.
5. Reviewer flips toolbar globals (density, reduced-motion, viewport) → decorator + viewport addon update the wrapper class and canvas frame.
6. Story re-renders with the new global; no remount.

## Component mapping

- All wiring lives in [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx), [`.storybook/main.ts`](../../../../../.storybook/main.ts), [`.storybook/obsidian-theme.css`](../../../../../.storybook/obsidian-theme.css). No new React components.
- The decorator is a thin function; framework patterns documented in [tech-stack.md § Storybook](../../../../standards/tech-stack.md).

## Storybook

| component                                                                                                                                                                                      | story file                                        | variants                                                                                                                                                          | mocks |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| Storybook scaffolding (config-level)                                                                                                                                                           | n/a (no component; F02 is config)                 | every existing story implicitly gains: theme=dark, theme=light, density=default, density=compact, rm=off, rm=on, viewport=sidebar, viewport=narrow, viewport=wide | none  |
| `ScaffoldingProbe` (`src/ui/foundations/ScaffoldingProbe.tsx`, optional small visual smoke probe — a div rendering the resolved values of `data-jim-theme`, `.jim-density-compact`, `.jim-rm`) | `src/ui/foundations/ScaffoldingProbe.stories.tsx` | probe:dark-default, probe:light-default, probe:dark-compact, probe:light-rm                                                                                       | none  |

Existing stories under `Composed / *` must opt into `parameters: { viewport: { defaultViewport: 'sidebar' } }` only where the component is expected to live in the sidebar (FinanceView). Modals + dashboards stay fullscreen.

Every state surfaced in the State machine maps to ≥1 variant via either a toolbar permutation (theme, density, rm, viewport) or the `ScaffoldingProbe` variants above.

## Back-link

- [./feature.md](./feature.md)
