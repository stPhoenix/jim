# Context — UI Polish across all Storybook stories

## Scope

Lift every existing Storybook story in `src/ui/**/*.stories.tsx` from "wired and themed" to "professional, polished, user-friendly". Polish work is purely visual / interaction / micro-UX. No new business behaviour, no new data, no new components. All changes land in:

- `src/styles.css` (token additions + per-block refinements)
- `src/ui/**/*.tsx` (markup tweaks for hierarchy, spacing, accessible labels, inline-style removal)
- `src/ui/**/*.stories.tsx` (story args, story-level fixtures, decorators, controls, viewport variants — never CSS bleed inside the story file)
- `.storybook/preview.tsx`, `.storybook/main.ts`, `.storybook/obsidian-theme.css` (decorator backgrounds, light-mode stub, viewport addon, controls)

Plugin runtime (`main.ts`, `FinanceView`, settings tab) consumes the same components, so polish flows automatically into the live plugin once components are touched — verifying inside Storybook is sufficient acceptance for this feature set.

## Out of scope

- New widgets, charts, or workflows.
- Schema, adapter, or store changes (sql.js, FxProvider, papaparse remain untouched).
- New routes, commands, ribbon actions, or settings.
- Dependency upgrades or swapping libraries (Recharts, Tailwind, Lucide stay).
- Mobile-only adjustments — plugin is desktop-only (`isDesktopOnly: true`, see [tech-stack.md](../../standards/tech-stack.md)).
- Accessibility audit beyond keyboard focus + contrast (full a11y pass is a separate feature).
- Animation framework introduction. Only CSS transitions and `prefers-reduced-motion` guards are in scope.
- Storybook addons beyond `@storybook/addon-docs` already configured, except the viewport addon if needed for breakpoint stories.

## Actors

- **Plugin user (primary)** — runs Obsidian on desktop, opens FinanceView in right sidebar, switches between dark/light themes, expects native-feeling Obsidian UI.
- **Plugin developer (secondary)** — reviews components through Storybook, expects stories that demonstrate every state cleanly, copy-paste-able fixtures, no dead inline styles.
- **Reviewer (tertiary)** — opens Storybook to sign off visual changes on a PR.

## Functional requirements

- **FR-01 — Design tokens.** `src/styles.css` exposes a documented set of semantic CSS custom properties scoped under `.jim-root` for: spacing scale (4px increments), radius scale, elevation/shadow, semantic colors (success / warning / danger / accent-soft), motion duration, and z-index layers. All existing magic hexes (e.g. `#4ad07a`, `#f5b942`, `#ff8c50`, `#ff8c50`, rgba(...) literals) are replaced by these tokens.
- **FR-02 — Focus & keyboard polish.** Every interactive element (`button`, `input`, `select`, `textarea`, `.jim-chip`, `.jim-tr` row, `.jim-th[role='button']`) has a visible `:focus-visible` ring that uses `var(--interactive-accent)` with sufficient contrast in both Obsidian dark and light themes. No `outline: none` without replacement.
- **FR-03 — Typography rhythm.** Plugin-scoped headings (`.jim-root h2/h3/h4`), labels (`.jim-form-label`, `.jim-filter-field`), and table headers share a documented type ramp (size, weight, letter-spacing, color role). Numeric values (`.jim-cell-num`, `.jim-balance-amount`) use tabular-nums and a consistent weight scale.
- **FR-04 — Dashboard composition polish.** `DashboardShell` + `ComposedDashboard` render with a balanced grid: filter bar → KPI row (balance + cashflow) → secondary chart row (pies) → table + transfers. Gap spacing, card backgrounds, and section dividers come from tokens (FR-01). Empty/loading variants use the same grid skeleton so layout does not jump between states.
- **FR-05 — FilterBar polish.** Active chips, hover, focus, and disabled states are visually distinct; the bar wraps gracefully at sidebar widths (320–480 px); fields have associated labels; the "Clear filters" and "Import CSV" actions read as primary vs tertiary; "main currency" indicator is a passive badge, not a button.
- **FR-06 — Balance widget polish.** Single dominant KPI (large balance amount), delta line with up/down semantics from FR-01 tokens; per-account breakdown is a compact, secondary list; rate-pending state has an inline indicator (not a hard-coded warning string); loading state renders a deterministic skeleton, not just italic text.
- **FR-07 — Chart card polish.** `CashflowWidget` and `Pies` share a `.jim-chart-card` shell (title, body, optional legend, optional footnote for "FX pending"). Recharts components use Obsidian CSS vars for axes, grid, and tooltip via [`charts/chartTheme`](../../../src/charts) — never inline hex. Pies have legends with accessible color swatches (>= 3:1 contrast against background).
- **FR-08 — Tables polish.** `TxnTable`, `TransfersSection`, and `FxInspectorPanel` table share a `.jim-table` base: sticky header, zebra/hover, density (default + compact via class modifier), sort affordance, badge column tone consistency, soft-deleted row treatment, and a uniform action-button cluster (`.jim-action-btn`). Horizontal overflow is handled with a shadow gradient instead of a raw scrollbar.
- **FR-09 — Modal/form polish.** `TxnEditForm`, `TransferPairEditForm`, `TransferPairPrompt` use a shared form layout grammar: title, optional helper text, field group, error region, footer actions (cancel = tertiary, primary = accent, danger = outlined red). Required-field indicators, validation error inline, and disabled save while invalid behave consistently.
- **FR-10 — Side-panel polish.** `AccountMgmtPanel` and `FxInspectorPanel` adopt the same `.jim-panel-section` rhythm (header, action cluster, content, footer). Account rows have an obvious archived state; opening-balance ledger renders as a labeled mini-table, not loose grid cells. FX lookup result reads as a clearly bordered card with date/rate/source line.
- **FR-11 — Settings & import workflow polish.** `SettingsTabShell` uses the shared form grammar from FR-09. `ImportWorkflow.stories.tsx` drops its inline-styled `Stepper`, `ResultPanel`, `ValidationErrorPanel`, `TransferGatePanel`, `NoticeStack`, `StatusBar` in favour of new `.jim-import-*` classes in `src/styles.css`; success/error/warn tones come from FR-01 tokens. Story still demonstrates idle / parsing / success / validation-error / transfer-gate-error.
- **FR-12 — Storybook scaffolding polish.** `.storybook/preview.tsx` defines an `obsidian-light` CSS variable set (currently only dark is stubbed in [`obsidian-theme.css`](../../../.storybook/obsidian-theme.css)), and exposes a theme toggle via Storybook globals so each story renders side-by-side or via a toolbar control in either theme. `parameters.viewport` is set up with sidebar (`320`), narrow (`480`), and wide (`960`) viewport presets so reviewers can check responsiveness. Stories list every state from their component's state machine — no missing variants.
- **FR-13 — Empty/loading/error consistency.** `EmptyState`, `BalanceWidget` loading, `TxnTable` empty, `Pies` empty-data, and `CashflowWidget` empty share a consistent empty-state grammar (icon, title, hint, optional CTA). Skeletons use a single shared `.jim-skeleton` utility (subtle pulse honoring `prefers-reduced-motion`).
- **FR-14 — Inline-style audit.** No `style={{...}}` literal remains in any `src/ui/**/*.tsx` or `*.stories.tsx` after polish; all visual rules live in `src/styles.css` (Tailwind utilities permitted per [code-style.md](../../standards/code-style.md)). Story-level wrapper sizing (e.g. `minHeight: 480`) moves to story-only classes in `styles.css` (prefixed `.jim-sb-`) or a `<div className>` already defined.

## Non-functional requirements

- **NFR-01 — Bundle budget.** Minified `main.js` stays under the 1.0 MB budget from [tech-stack.md#bundle-budget](../../standards/tech-stack.md). Verify by running `pnpm build` before/after; new CSS does not pull additional JS deps.
- **NFR-02 — No regressions in Vitest.** All existing tests pass. New polish ships no behaviour change; if a test asserts class names, update test or polish to keep equivalent semantics.
- **NFR-03 — Theme parity.** Every polished surface renders correctly under both `obsidian-dark` and `obsidian-light` backgrounds in Storybook. Manual review checklist in each `feature.md` lists the surfaces to eyeball.
- **NFR-04 — Reduced motion.** All transitions and skeleton pulses respect `@media (prefers-reduced-motion: reduce)`.
- **NFR-05 — Contrast.** Text-on-background pairs (label vs muted vs faint) meet WCAG AA (4.5:1 for body, 3:1 for large/UI) in both Obsidian themes. Verified with manual eyedropper, not a tool — listed as story-level reviewer checklist.
- **NFR-06 — Lint + types clean.** `pnpm typecheck`, `pnpm lint`, `pnpm format --check` all pass.
- **NFR-07 — Madge clean.** No new cyclic imports introduced. Run `pnpm madge` per [tech-stack.md](../../standards/tech-stack.md) test row.
- **NFR-08 — File-name + structure conventions.** All new files follow [code-style.md](../../standards/code-style.md): `camelCase.ts` modules, `PascalCase.tsx` components, story files colocated as `Foo.stories.tsx` next to `Foo.tsx`.

## Constraints

- Stack is fixed by [tech-stack.md](../../standards/tech-stack.md). No new runtime deps.
- Obsidian CSS variables are the source of truth for theme colors. Every new color token derives from them; no hard-coded hex outside the `.storybook/obsidian-theme.css` stub.
- Layer rule from [code-style.md](../../standards/code-style.md): UI imports go through state/adapters; polish work must not introduce UI → platform shortcuts.
- Tailwind utilities are allowed but must be scoped under `.jim-root` (no global utility leakage outside the plugin scope).
- Stories must not import from `tests/` (test mocks live there and are wired via the Vite alias, not import).
- Storybook framework is `@storybook/react-vite`; sticking with `addon-docs` plus optionally the viewport addon (already-shipped Storybook 10 core).

## Glossary

- **Story file** — `src/ui/**/*.stories.tsx`. Defines a Storybook meta + stories per component.
- **Decorator** — wrapper component that wraps every story; currently mounts `.jim-root .jim-finance-root` with 16px padding (see [`.storybook/preview.tsx`](../../../.storybook/preview.tsx)).
- **Slot** — named child prop passed to `DashboardShell` (`balanceWidget`, `cashflowWidget`, `pies`, `table`, `transfersSection`).
- **Token** — CSS custom property exposed under `.jim-root` (e.g. `--jim-space-2`, `--jim-color-success`).
- **Density** — UI compactness mode; default vs compact (`.jim-density-compact`) is a single class modifier on the root.
- **Chart card** — visual shell `.jim-chart-card` wrapping a Recharts chart: title, body, footnote.
- **Panel section** — visual shell `.jim-panel-section` used inside modals (account mgmt, FX inspector).
- **Rate pending** — UI state when an FX rate has not yet been resolved for a non-main-currency transaction; rendered as a soft warning indicator.

## Open questions

- **OQ-01** — Should the theme toggle in Storybook switch only the background, or also load a real light-mode CSS-var set? Recommendation: ship the light-mode stub (FR-12) so the toggle is meaningful.
- **OQ-02** — Density toggle: ship as a global Storybook toolbar control, per-story arg, or per-component prop? Recommendation: global Storybook toolbar control to avoid prop pollution.
- **OQ-03** — Soft-deleted row in `TxnTable` currently uses opacity + line-through. Keep, or move to a dedicated faint-strike token? Defer: keep current treatment but token-ize the opacity value.
- **OQ-04** — `.jim-balance-amount` font-size jump (24px) is the only "big number" today. Adopt a 28-32 px hero size for emphasis, or keep restrained to match Obsidian's chrome? Recommendation: keep 24-28 range, no larger.
- **OQ-05** — Whether to introduce a shared icon component (lucide-react wrapper with consistent stroke/size) or rely on raw imports. Defer: raw imports for now; revisit if duplication piles up.
