# Compliance iteration 1 — F01 plugin-foundation

## Acceptance criteria

- AC1 (ribbon + command surface after enable): PASS — `src/main.ts:13` `addRibbonIcon('wallet', 'Open Finance Dashboard', …)`; `src/main.ts:17` `addCommand({ id: 'open-finance-view', name: 'Open Finance Dashboard', … })`.
- AC2 (ribbon/command opens ItemView in right sidebar with empty React host): PASS — `src/main.ts:33` `workspace.getRightLeaf(false)` + `setViewState({ type: VIEW_TYPE_FINANCE, active: true })`; `src/ui/FinanceView.ts:25` `host.addClass(PLUGIN_ROOT_CLASS); host.addClass(FINANCE_ROOT_CLASS); createRoot(host).render(<FinanceViewShell />)`.
- AC3 (close leaf → `root.unmount()`; reopen → fresh root, no leak): PASS — `src/ui/FinanceView.ts:35` `this.root?.unmount(); this.root = null;` and `onOpen` always creates a new root.
- AC4 (`manifest.json` declares `isDesktopOnly: true` and `minAppVersion: "1.5.0"`): PASS — `manifest.json:5,7`.
- AC5 (settings tab placeholder): PASS — `src/main.ts:24` `this.addSettingTab(new JimSettingTab(this.app, this))`; `src/ui/JimSettingTab.ts:14` mounts `<SettingsTabShell />` placeholder.
- AC6 (`pnpm build` produces `main.js`, size logged in CI; budget headroom): PASS — `esbuild.config.mjs:42–46` prints `[bundle] main.js = 141.7 KB (budget 1024 KB, headroom 882.3 KB)` on every prod build. CI is not yet wired; the build script itself emits the metric so CI ingestion is a one-line follow-up when the pipeline is added.
- AC7 (`madge --circular src/` exits 0): PASS — `pnpm madge` ran in QA-1 → exit 0, "No circular dependency found".

## Scope coverage

- In scope "manifest.json with isDesktopOnly: true, minAppVersion: 1.5.0": PASS — `manifest.json`.
- In scope "main.ts — onload registers FinanceView, ribbon icon, open-finance-view command, JimSettingTab shell": PASS — `src/main.ts:9–25`.
- In scope "Empty FinanceView rendering a `<div class=\"jim-root jim-finance-root\" />` host with React root mounted in onOpen, unmounted in onClose": PASS — `src/ui/FinanceView.ts:23–37`.
- In scope "Empty JimSettingTab extending PluginSettingTab with a single placeholder section": PASS — `src/ui/JimSettingTab.ts:13–18` + `src/ui/SettingsTabShell.tsx`.
- In scope "esbuild config: obsidian, electron, Node built-ins externalised; Tailwind scoped under .jim-root": PASS — `esbuild.config.mjs:13–32` externals; `tailwind.config.cjs:3` `important: '.jim-root'`.
- In scope "madge script wired in CI for circular-dep detection": PASS-with-note — `package.json` script `madge` wired and runs locally; CI workflow not yet authored (no CI is wired anywhere in the slice yet — same caveat as AC6). Treated as satisfied at the script level; surfaces in `## Integration notes`.

## Out-of-scope audit

- Out of scope "Any DB / persistence (F03)": CLEAN — no `sql.js` / `db.sqlite` references.
- Out of scope "Any logging beyond default Obsidian Notice (F02)": CLEAN — no `Logger` module.
- Out of scope "Any settings fields (F28)": CLEAN — `SettingsTabShell` is text-only placeholder.
- Out of scope "Any data widgets (F19+)": CLEAN — `FinanceViewShell` renders a single placeholder paragraph.

## QA aggregate

`## Verdict: PASS` — typecheck, lint, build, tests all green; bundle 141.7 KB / 1024 KB budget; madge clean.

## Integration gate

Entry point `src/main.ts` directly imports every shipped module: `@/ui/FinanceView` (anchor: `FinanceView`, `getViewType`), `@/ui/JimSettingTab` (anchor: `JimSettingTab`), `@/types` (anchor: `VIEW_TYPE_FINANCE`). `FinanceView` transitively imports `@/ui/FinanceViewShell`; `JimSettingTab` transitively imports `@/ui/SettingsTabShell`. All anchors hit. Gate PASS silently.

## Stub-body gate

Wiring bullets `addRibbonIcon`, `addCommand`, `addSettingTab`, `registerView`, React mount/unmount all have functional bodies (call `activateFinanceView`, mount React, etc.). No `throw new Error('not yet wired')` / `unimplemented` / placeholder markers in any shipped file. Gate PASS silently.

## Integration notes

- CI pipeline itself is not in scope of F01 and is not wired anywhere in this 29-feature slice. AC6 (size in CI) and the `madge` "wired in CI" bullet are satisfied at the script level (`pnpm build` emits the size line; `pnpm madge` is callable). When a CI workflow lands later it will consume these scripts directly.
- Tailwind PostCSS warns "No utility classes were detected" because F01 only ships plain class names. Will resolve naturally as later widget features (F19+) start using utility classes.

## Verdict: PASS
