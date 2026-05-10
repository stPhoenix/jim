# F02 — Storybook scaffolding (theme toggle, viewport, light stub)

## Purpose

Turn Storybook into a credible review surface for the polish work. See [context.md#fr-12](../../context.md) and [context.md#nfr-03](../../context.md). Today `.storybook/preview.tsx` exposes `obsidian-dark` / `obsidian-light` backgrounds but only dark CSS-var values are stubbed in [`.storybook/obsidian-theme.css`](../../../../../.storybook/obsidian-theme.css); the "light" background is a misleading lie. F02 stubs an Obsidian-light CSS-var set, wires a Storybook toolbar control for theme + density + reduced-motion + RTL, and configures viewport presets so reviewers can test sidebar / narrow / wide widths.

## Scope

In scope:

- Extend `.storybook/obsidian-theme.css` with a light-mode block scoped to `[data-jim-theme='light']` (or `.theme-light`), mirroring Obsidian's actual light theme vars (`--background-primary: #fafafa`, `--text-normal: #222`, etc.).
- `preview.tsx` decorator reads a Storybook global (`jimTheme`) and sets `data-jim-theme` on the wrapper.
- Add toolbar globals: `jimTheme` (dark|light), `jimDensity` (default|compact), `jimReducedMotion` (off|on; sets `prefers-reduced-motion` via media-query mock or wrapper class `.jim-rm`).
- Configure `parameters.viewport` with three presets: sidebar (320 × 720), narrow (480 × 720), wide (960 × 720). Default sidebar.
- Configure `parameters.controls` defaults: `expanded: true`, `sort: 'requiredFirst'`.
- Remove default `layout: 'padded'` for dashboard-level stories that should be `fullscreen` (already done in two files — sweep the rest).

Out of scope:

- New addons beyond `@storybook/addon-docs` and the viewport addon already in Storybook core.
- New design tokens (those live in F01).
- Per-story rewrites (those land in F03..F10).

## Acceptance criteria

1. `.storybook/obsidian-theme.css` defines a second selector block for light mode whose variables map to a credible Obsidian-light palette; toggling `jimTheme` in the Storybook toolbar swaps the rendered theme on every story. — covers FR-12, NFR-03.
2. `preview.tsx` registers `jimTheme`, `jimDensity`, `jimReducedMotion` as Storybook globals with toolbar controls (icon + name + items array). — covers FR-12.
3. The decorator applies `data-jim-theme`, `.jim-density-compact` (when density=compact), and a `.jim-rm` class (when reduced-motion=on) to the `.jim-root` wrapper. — covers FR-12.
4. `parameters.viewport` is registered in `preview.tsx` with three presets and the sidebar preset as default for stories that opt in (`parameters: { viewport: { defaultViewport: 'sidebar' } }`). — covers FR-12.
5. `parameters.controls.expanded` stays `true`; `parameters.controls.sort` is `'requiredFirst'`. — covers FR-12.
6. Visual smoke check (manual, no automation): open any story under `Composed / Dashboard`, toggle theme + viewport + density, and confirm layout reflows without errors. — covers FR-12, NFR-03.
7. `pnpm storybook --ci` boots successfully (no addon resolution errors). — covers NFR-03.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md) — tokens consumed by the decorator's light/dark variants.
- Anchors: [context.md#fr-12](../../context.md), [context.md#nfr-03](../../context.md).

## Implementation notes

- Storybook viewport addon usage + globals + toolbar pattern: configure via `parameters.viewport` and `globalTypes` in `preview.tsx` — see [tech-stack.md § Storybook](../../../../standards/tech-stack.md) for current install (Storybook 10 react-vite, already shipped).
- Decorator scoping rule (`.jim-root`, no global bleed): [code-style.md § Styling](../../../../standards/code-style.md).
- Where files live: [project-structure.md `.storybook/`](../../../../standards/project-structure.md).
- Framework-first principle (use Storybook native globals, do not hand-roll a theme provider): [best-practices.md § Framework First](../../../../standards/best-practices.md).

## Open questions

- Whether to also persist toolbar selections across reloads via Storybook's built-in URL-state. Resolution: leave at framework default (URL-state) — no extra work.
- Whether to add an additional `obsidian-mid-contrast` background. Resolution: defer; reviewer needs dark + light, mid-contrast is an Obsidian niche.
