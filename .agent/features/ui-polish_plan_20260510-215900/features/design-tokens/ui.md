# F01 — UI: Design tokens

## Layout

Tokens are not user-visible. The reviewable artefact is a single Storybook page (`Foundations / Design tokens`) demonstrating each scale.

```
+-------------------------------------------------------------+
| Design tokens                                               |
|-------------------------------------------------------------|
| Spacing                                                     |
| [0] [2] [4] [8] [12] [16] [24]   ← swatch rectangles        |
|                                                             |
| Radius                                                      |
| ▢ sm  ▢ md  ▢ lg  ⬭ pill                                    |
|                                                             |
| Type ramp                                                   |
| xs 11  sm 12  md 13  body 14  lg 16  hero 24               |
|                                                             |
| Semantic colors                                             |
| ▆ success   ▆ warning   ▆ danger   ▆ accent-soft           |
|                                                             |
| Motion                                                      |
| pulse · fade-fast · fade-base · fade-slow                  |
|                                                             |
| Focus ring                                                  |
| [Button (default)] [Button (focus-visible)]                |
|                                                             |
| Skeleton                                                    |
| ░░░░░░░░░░  (pulses; flat under prefers-reduced-motion)     |
+-------------------------------------------------------------+
```

## State machine

```
idle ──(toggle prefers-reduced-motion)──▶ reduced-motion
reduced-motion ──(toggle off)──▶ idle
idle ──(focus button)──▶ focused
focused ──(blur)──▶ idle
```

Tokens themselves have no state; the demo page has the four observable states above.

## Event flow

1. User opens `Foundations / Design tokens` story.
2. Decorator mounts `.jim-root .jim-finance-root`; tokens resolve.
3. User Tab-focuses the demo buttons → `:focus-visible` ring appears using `--interactive-accent`.
4. User toggles Storybook's reduced-motion global → `.jim-skeleton` animation halts.
5. User toggles theme (F02 dependency) → tokens recompute against light or dark Obsidian vars; visual output adapts.

## Component mapping

- Tokens live in [`src/styles.css`](../../../../../src/styles.css). No new TSX component for tokens themselves.
- New `src/ui/foundations/DesignTokens.tsx` — pure presentation component listing tokens; consumed only by the Storybook story.
- Styling primitives layer alignment described in [tech-stack.md § UI Layer](../../../../standards/tech-stack.md) and [tech-stack.md § Styling Layer row](../../../../standards/tech-stack.md).

## Storybook

| component                                              | story file                                    | variants                                                                                                                                                                                                                                                                                     | mocks                                   |
| ------------------------------------------------------ | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `DesignTokens` (`src/ui/foundations/DesignTokens.tsx`) | `src/ui/foundations/DesignTokens.stories.tsx` | catalogue:default (idle), catalogue:focused (auto-tabs first button via `play` fn from `storybook/test`), catalogue:reduced-motion (global `prefers-reduced-motion` mocked via Storybook global), catalogue:light (background `obsidian-light`), catalogue:dark (background `obsidian-dark`) | none (pure presentational; no fixtures) |

Story uses the Obsidian theme decorator from [`.storybook/preview.tsx`](../../../../../.storybook/preview.tsx). Reduced-motion variant requires a new Storybook global toggle added in F02; until F02 lands, the `reduced-motion` variant can be inspected via the existing browser-level OS toggle. Note: this story is also the visual regression baseline for every token; any change to `--jim-*` must update its snapshot.

## Back-link

- [./feature.md](./feature.md)
