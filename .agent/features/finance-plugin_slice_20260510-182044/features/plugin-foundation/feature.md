# F01 — Plugin foundation

## Purpose

Boot the plugin shell so all later features have a host. Registers the Obsidian `Plugin` lifecycle, ribbon icon, command, an empty `FinanceView` (`ItemView`) opened in the right sidebar, and an empty settings tab. Establishes esbuild externals, bundle-budget tooling, and the `.jim-root` Tailwind scope. Covers [FR-44 (FinanceView)](../../context.md#dashboard) and bootstraps [NFR-01](../../context.md#non-functional-requirements) and [NFR-09](../../context.md#non-functional-requirements).

## Scope

In scope:

- `manifest.json` with `isDesktopOnly: true`, `minAppVersion: 1.5.0`.
- `main.ts` — `onload` registers `FinanceView`, ribbon icon (`lucide-react`), `open-finance-view` command, and `JimSettingTab` shell.
- Empty `FinanceView` rendering a `<div class="jim-root jim-finance-root" />` host with React root mounted in `onOpen`, unmounted in `onClose`.
- Empty `JimSettingTab` extending `PluginSettingTab` with a single placeholder section.
- esbuild config: `obsidian`, `electron`, Node built-ins externalised; Tailwind scoped under `.jim-root`.
- `madge` script wired in CI for circular-dep detection.

Out of scope:

- Any DB / persistence (F03).
- Any logging beyond default Obsidian `Notice` (F02).
- Any settings fields (F28).
- Any data widgets (F19+).

## Acceptance criteria

1. Installing the plugin into a dev vault and enabling it surfaces a ribbon icon and `Open Finance Dashboard` command.
2. Triggering either ribbon or command opens an `ItemView` in the right sidebar showing only the empty React host.
3. Closing the leaf calls `root.unmount()`; reopening creates a fresh root with no leak.
4. `manifest.json` declares `isDesktopOnly: true` and `minAppVersion: "1.5.0"`.
5. Settings → community plugins → Jim shows the settings tab placeholder.
6. `pnpm build` produces a `main.js` whose minified size is reported in CI; budget headroom logged (target < 1.5 MB excluding sql.js WASM).
7. `madge --circular src/` exits 0.

## Dependencies

- None (foundational).
- Backreferences: [context.md — Dashboard](../../context.md#dashboard) and [Non-functional requirements](../../context.md#non-functional-requirements).

## Implementation notes

- Lifecycle wiring per [code-style.md — Obsidian Plugin Patterns](../../../../standards/code-style.md#obsidian-plugin-patterns) — every `registerEvent`/`addCommand` auto-cleaned by Obsidian.
- React root protocol per [code-style.md — React 18](../../../../standards/code-style.md#react-18): mount in `ItemView.onOpen`, unmount in `onClose`.
- Bundle externals and target per [tech-stack.md — Externals](../../../../standards/tech-stack.md#externals-not-bundled) and [tech-stack.md — Bundle Budget](../../../../standards/tech-stack.md#bundle-budget).
- Tailwind scoping rule per [code-style.md — Styling](../../../../standards/code-style.md#styling-tailwind--obsidian).
- Imports layered per [code-style.md — Imports & Module Boundaries](../../../../standards/code-style.md#imports--module-boundaries); `madge` enforced.
- KISS / Framework-First per [best-practices.md — Core Principles](../../../../standards/best-practices.md#core-principles).

## Open questions

- None feature-specific. Inherits OQ-03 (locale source) and OQ-05 (sweep trigger) from [context.md](../../context.md#open-questions).
