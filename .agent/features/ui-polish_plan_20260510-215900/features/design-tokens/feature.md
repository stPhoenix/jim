# F01 — Design tokens, focus, typography, motion, skeleton primitive

## Purpose

Establish the `.jim-root`-scoped CSS-var surface every downstream polish feature consumes. See [context.md#fr-01](../../context.md), [context.md#fr-02](../../context.md), [context.md#fr-03](../../context.md), [context.md#fr-13](../../context.md), [context.md#nfr-04](../../context.md), [context.md#nfr-05](../../context.md). Today `src/styles.css` mixes ad-hoc rules with hard-coded hexes (`#4ad07a`, `#f5b942`, `#ff8c50`, rgba literals) and no documented scale. F01 replaces those with semantic tokens, adds focus-visible defaults, a typography ramp, motion duration tokens, a `.jim-skeleton` utility, and a `prefers-reduced-motion` guard. Nothing downstream can polish coherently until these primitives land.

## Scope

In scope:

- Spacing scale `--jim-space-{0..6}` (0/2/4/8/12/16/24 px).
- Radius `--jim-radius-{sm,md,lg,pill}` (3/6/10/999).
- Elevation `--jim-shadow-{sm,md}` derived from Obsidian background-modifier shadow tokens.
- Semantic color tokens `--jim-color-{success,warning,danger,accent-soft,muted-surface}` — each a thin wrapper around Obsidian theme vars (or rgba derived from them, never raw hex).
- Type ramp `--jim-font-{xs,sm,md,lg,xl,2xl}` (11/12/13/14/16/24) with companion weight & letter-spacing tokens for label vs body vs heading.
- Motion `--jim-duration-{fast,base,slow}` (80/160/240 ms) + `--jim-ease-out`.
- Focus ring rule `:focus-visible` on every `.jim-root` interactive surface using `--interactive-accent` + outline-offset.
- `.jim-skeleton` utility: deterministic pulse honoring `@media (prefers-reduced-motion: reduce)`.
- Migrate every existing magic hex / rgba in `src/styles.css` to a token (`.jim-up`, `.jim-down`, `.jim-badge-pending`, `.jim-warn`, etc.).
- Document the token catalogue at the top of `src/styles.css` as a comment block (one short paragraph).

Out of scope:

- Per-component styling tweaks (handled in F03..F10).
- Light-mode CSS-var stub (handled in F02).
- Tailwind config changes — no new utilities defined; this lives in raw CSS for predictability and to avoid bloating the Tailwind safelist.

## Acceptance criteria

1. `src/styles.css` opens with a tokens block under `.jim-root` declaring every token listed in Scope; reviewers can grep `--jim-` to find them. — covers FR-01.
2. `grep -nE '#[0-9a-fA-F]{3,8}|rgba\(' src/styles.css` returns only matches inside the token definition block (semantic vars), not inside per-component rules. — covers FR-01.
3. Every `.jim-root button`, `.jim-root input`, `.jim-root select`, `.jim-root textarea`, `.jim-chip`, `.jim-tr`, `.jim-th[role='button']`, `.jim-settings-button` shows a visible focus ring via `:focus-visible` with `outline: 2px solid var(--interactive-accent)` and `outline-offset: 2px`. — covers FR-02.
4. `.jim-root` typography rules (h2/h3/h4, `.jim-form-label`, `.jim-filter-field`, table `th`, `.jim-balance-amount`, `.jim-cell-num`) reference the type ramp tokens, not literal `px` font sizes. — covers FR-03.
5. `.jim-balance-amount` and `.jim-cell-num` both apply `font-variant-numeric: tabular-nums`. — covers FR-03.
6. `.jim-skeleton` utility renders a pulse animation that flatlines (zero animation) under `@media (prefers-reduced-motion: reduce)`. — covers FR-13, NFR-04.
7. `.jim-up`, `.jim-down`, `.jim-badge-{pending,orphan,invalid,paired}`, `.jim-warn`, `.jim-rate-pending` use `--jim-color-{success,danger,warning,...}` tokens, not literal hex. — covers FR-01, NFR-05.
8. Token catalogue comment block at the top of `src/styles.css` lists each token group and its purpose in one line each. — covers FR-01.
9. `pnpm typecheck && pnpm lint` pass on the touched file. — covers FR-01.
10. Visual review under both `obsidian-dark` and `obsidian-light` Storybook backgrounds shows token-driven colors render correctly on each (light mode CSS-vars stub arrives in F02 — this AC verifies contrast against current dark-only stub plus a stubbed light override declared inline in this PR's review). — covers NFR-05.

## Dependencies

- None.
- Consumed by [F02 storybook-scaffolding](../storybook-scaffolding/feature.md), [F03 dashboard-shell](../dashboard-shell/feature.md), [F04 filter-bar](../filter-bar/feature.md), [F05 balance-widget](../balance-widget/feature.md), [F06 chart-cards](../chart-cards/feature.md), [F07 tables](../tables/feature.md), [F08 modal-forms](../modal-forms/feature.md), [F09 side-panels](../side-panels/feature.md), [F10 settings-import-cleanup](../settings-import-cleanup/feature.md).
- Anchors: [context.md#functional-requirements](../../context.md#functional-requirements).

## Implementation notes

- Token naming + scoping conventions: [code-style.md § Styling (Tailwind + Obsidian)](../../../../standards/code-style.md).
- Obsidian theme vars to alias against (`--text-normal`, `--background-modifier-border`, `--interactive-accent`, …): listed in [tech-stack.md § UI Layer](../../../../standards/tech-stack.md).
- Where to add the token block in source: [project-structure.md `src/styles.css`](../../../../standards/project-structure.md).
- Best-practices framework-first rule (do not invent a new design system; layer thin tokens on Obsidian vars): [best-practices.md § Core Principles — Framework First](../../../../standards/best-practices.md).

## Open questions

- Should success / warning / danger tokens derive from Obsidian's `--color-green` / `--color-orange` / `--color-red` (which exist in Obsidian but are unstubbed in [`obsidian-theme.css`](../../../../../.storybook/obsidian-theme.css)) with a fallback chain, or from custom rgba over `--background-secondary`? Resolution: prefer Obsidian color vars with a fallback chain in the token definition itself (e.g. `--jim-color-success: var(--color-green, #3aa17e);`). Add the missing stubs to `obsidian-theme.css` in F02 once light-mode work happens there.
- Whether to expose tokens at `:root` or only under `.jim-root`. Resolution: keep under `.jim-root` per [code-style.md § Styling](../../../../standards/code-style.md) (no global utility leakage).
