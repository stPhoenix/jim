# Impl iteration 1 — F01 plugin-foundation

## Summary

Bootstrapped the Obsidian plugin shell: TypeScript + esbuild + Tailwind + ESLint + Vitest scaffolding, `manifest.json` (`isDesktopOnly: true`, `minAppVersion: 1.5.0`), `JimPlugin` lifecycle that registers `FinanceView` (right-sidebar `ItemView`), ribbon icon, `open-finance-view` command, and an empty `JimSettingTab`. React roots mount in `onOpen` / `display` and unmount in `onClose` / `hide`. esbuild externalises `obsidian`/`electron`/Node built-ins. Tailwind scoped under `.jim-root` via `important` config. `madge --circular` wired.

## Files touched

- `package.json` — pnpm scripts (`build`, `dev`, `typecheck`, `lint`, `test`, `madge`), prod + dev dep manifest.
- `manifest.json` — Obsidian plugin metadata (`isDesktopOnly: true`, `minAppVersion: "1.5.0"`).
- `versions.json` — Obsidian compat map.
- `tsconfig.json` — strict TS, `@/*` → `src/*` alias, ESNext modules, JSX automatic.
- `esbuild.config.mjs` — bundles `src/main.ts` → `main.js`, externals per tech-stack, prod minification + bundle-size logging.
- `tailwind.config.cjs` — `important: '.jim-root'` for Obsidian-safe scope, content scan `src/**/*.{ts,tsx}`, preflight off.
- `postcss.config.cjs` — Tailwind + autoprefixer pipeline for `src/styles.css` → `styles.css`.
- `eslint.config.mjs` — flat config, `@typescript-eslint/recommended`, `no-restricted-imports` blocks `obsidian` imports outside `src/main.ts` / `src/ui/**` / `src/adapters/**` (domain/store layer guard per code-style).
- `.prettierrc` — 100-col, single quotes, trailing commas all.
- `vitest.config.ts` — node env, `@/` alias, `passWithNoTests: true`.
- `.gitignore` — `node_modules`, `main.js`, logs, coverage.
- `src/types.ts` — `VIEW_TYPE_FINANCE = 'jim-finance'`, `PLUGIN_ROOT_CLASS`, `FINANCE_ROOT_CLASS` `as const`.
- `src/styles.css` — Tailwind directives + `.jim-root` / `.jim-finance-root` base.
- `src/ui/FinanceView.ts` — `ItemView` subclass; mounts React root in `onOpen`, unmounts in `onClose`.
- `src/ui/FinanceViewShell.tsx` — empty React shell with Suspense fallback (placeholder for sql.js lazy load in F03).
- `src/ui/JimSettingTab.ts` — `PluginSettingTab` subclass; mounts React placeholder in `display`, unmounts in `hide`.
- `src/ui/SettingsTabShell.tsx` — placeholder section.
- `src/main.ts` — `JimPlugin extends Plugin`; `onload` registers view + ribbon + command + settings tab; `onunload` detaches view leaves; `activateFinanceView()` opens or reveals right-sidebar leaf.

## Tests added or updated

- None. F01 acceptance criteria are integration concerns (Obsidian runtime, build output, settings UI presence) verified manually per the SRS smoke checklist; no pure-logic units exist yet in this slice. Vitest configured with `passWithNoTests: true` so the gate is green until F02+ add real tests.

## Addressed gaps from previous iteration

Not applicable — first iteration.

## Deviations from feature.md

- **`main.ts` uses `export default class JimPlugin`** — Obsidian's plugin loader instantiates the default export of `main.js`. This violates the project-wide "no default exports" rule in [code-style.md — TypeScript](../../../../standards/code-style.md#typescript), but the rule is overridden by the platform constraint (Obsidian docs require `module.exports` / default export of the Plugin class). All other modules use named exports.
- **Bundle budget in CI**: AC #6 says CI logs bundle size. The skill is project-local (no CI yet); the size print is emitted by `esbuild.config.mjs` on every prod build (`[bundle] main.js = 141.7 KB (budget 1024 KB, headroom 882.3 KB)`). When CI is added in a later milestone, it will surface this line directly. Treated as satisfied at the build-script level.
- **`SettingsTabShell` mounted via React** even though F01 settings is a static placeholder. ui.md component-mapping table calls for it; mounting React now keeps a uniform pattern with later F28 settings work.

## Assumptions

- Obsidian plugin convention: bundled artefact is `main.js` at project root next to `manifest.json`; `styles.css` (compiled by PostCSS) sits next to it. Source lives under `src/`.
- pnpm + Node 20+ available locally and in CI (Node 24 confirmed in dev environment, satisfies the Node 20 LTS minimum).
- Tailwind v3 (not v4 alpha) chosen for stability and `important` config support (v4's scoping story is still in flux).
- `addRibbonIcon('wallet', …)` uses Obsidian's built-in Lucide-based icon set; no `lucide-react` import needed for F01 (the dep is declared for later widget features).

## Open questions

None. Inherits OQ-03 (locale source) and OQ-05 (sweep trigger) from `context.md`; both deferred to their owning features (F18, F17).
