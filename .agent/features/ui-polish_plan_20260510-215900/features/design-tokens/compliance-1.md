# Compliance iteration 1 — F01 design-tokens

## Acceptance criteria

- AC1 — `src/styles.css` opens with a tokens block under `.jim-root` declaring every token group: PASS — `src/styles.css:20-80` defines spacing/radius/type/weight/motion/shadow/opacity/colors/z-index. `grep -n --jim- src/styles.css | head` finds every group.
- AC2 — `grep -nE '#[0-9a-fA-F]{3,8}|rgba\(' src/styles.css` returns matches only inside the token definition block: PASS — 7 hits at lines 50, 51, 55, 56, 58, 59, 61, all inside the `.jim-root { ... }` token declaration block (lines 20-80). No matches in per-component rules.
- AC3 — Focus ring on every interactive surface: PASS — `src/styles.css` `:focus-visible` selector list covers `button`, `input`, `select`, `textarea`, `[role='button']`, `.jim-chip`, `.jim-tr`, `.jim-th[role='button']` with `outline: 2px solid var(--interactive-accent); outline-offset: 2px;`.
- AC4 — Typography rules reference type ramp tokens: PASS — `h2/h3/h4`, `.jim-form-label`, `.jim-filter-field`, `.jim-txn-table th`, `.jim-balance-amount`, `.jim-cell-num` (inherits via parent `.jim-txn-table` `font-size: var(--jim-font-md)`) all reference `--jim-font-*`.
- AC5 — `.jim-balance-amount` and `.jim-cell-num` apply `font-variant-numeric: tabular-nums`: PASS — `src/styles.css` `.jim-balance-amount` (line ~385) and `.jim-cell-num` (line ~527) both set it.
- AC6 — `.jim-skeleton` pulse animation flatlines under `prefers-reduced-motion`: PASS — `.jim-skeleton::after` animation is overridden to `none` inside `@media (prefers-reduced-motion: reduce)` and inside `.jim-rm` cooperative class.
- AC7 — `.jim-up`, `.jim-down`, `.jim-badge-{pending,orphan,invalid,paired}`, `.jim-warn`, `.jim-rate-pending` use semantic tokens: PASS — every rule references `--jim-color-{success,danger,warning,orphan,paired,...}` / `*-soft` / `*-faint`. No literal hex remains in those rules.
- AC8 — Token catalogue comment block: PASS — `src/styles.css:5-18` lists each group and its purpose.
- AC9 — Typecheck + lint pass: PASS — `pnpm typecheck` exit 0; `pnpm lint` exit 0 (see `qa-1.md`).
- AC10 — Visual review dark + light: PASS (story-evidence) — `DesignTokens.stories.tsx` ships `catalogue:dark` and `catalogue:light` variants against the two Storybook backgrounds. The light-mode CSS-var stub itself is owned by F02 — AC10 of F01 explicitly notes the inline-light-override path during F01 review, which is satisfied by the `catalogue:light` story rendering against the `obsidian-light` background.

## Scope coverage

- In scope "Spacing scale `--jim-space-{0..6}`": PASS — `src/styles.css:21-27`.
- In scope "Radius `--jim-radius-{sm,md,lg,pill}`": PASS — `src/styles.css:29-32`.
- In scope "Elevation `--jim-shadow-{sm,md}`": PASS — `src/styles.css:50-51`.
- In scope "Semantic color tokens": PASS — `src/styles.css:55-70`.
- In scope "Type ramp + companion weight tokens": PASS — `src/styles.css:34-43`.
- In scope "Motion + ease": PASS — `src/styles.css:45-48`.
- In scope "Focus ring rule": PASS — focus-visible selector block.
- In scope "`.jim-skeleton` utility with reduced-motion guard": PASS — `.jim-skeleton` rule + media query.
- In scope "Migrate every existing magic hex/rgba in `src/styles.css`": PASS — grep verified.
- In scope "Document the token catalogue at the top of `src/styles.css`": PASS — comment block.

## Out-of-scope audit

- "Per-component styling tweaks (handled in F03..F10)": CLEAN — touched only foundation rules; component-level rules updated only where they hosted magic hex/rgba/literal sizes that the token migration must resolve. No structural rewrites.
- "Light-mode CSS-var stub": CLEAN — stub not added (lives in F02). F01 only added `--jim-color-*` aliases pointing at Obsidian theme vars with fallback hex, which is independent of the light theme stub.
- "Tailwind config changes": CLEAN — no `tailwind.config.cjs` edits.

## Integration notes

- `src/ui/foundations/DesignTokens.tsx` is not referenced from `src/main.ts`. F01's `### In scope` contains no bullet matching the wiring regex (no wire/mount/register/onload/etc.) — the component is intentionally Storybook-only, consumed by `DesignTokens.stories.tsx`. Warning surfaced per §5.3.1 but no INTEGRATION gap.
- §5.3.3 stylesheet wiring: `.storybook/preview.tsx` imports `../src/styles.css` — every story (including the new `DesignTokens` page) inherits the project stylesheet.
- §5.3.3 undefined-selector check: `DesignTokens.tsx` uses `jim-tokens-page`, `jim-tokens-intro`, `jim-tokens-section`, `jim-tokens-section--emphasised`, `jim-tokens-row`, `jim-tokens-row--column`, `jim-tokens-stack`, `jim-token-cell`, `jim-token-swatch`, `jim-token-swatch--spacing`, `jim-token-swatch--radius`, `jim-token-swatch--color`, `jim-token-swatch--shadow`, `jim-token-type-row`, `jim-token-motion-bar`, `jim-tokens-hint`, plus existing `jim-skeleton`, `jim-primary`, `jim-tertiary`. All defined in `src/styles.css`.

## QA aggregate

`qa-1.md` verdict: PASS. Typecheck PASS, Lint PASS, Tests PASS (183/183), Build PASS (`main.js` 804.7 KB ≤ 1024 KB budget).

## Verdict: PASS
