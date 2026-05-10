# F10 — Settings + Import workflow polish + inline-style audit + final gate

## Purpose

Three goals rolled into the final feature. See [context.md#fr-11](../../context.md), [context.md#fr-14](../../context.md), [context.md#nfr-01](../../context.md), [context.md#nfr-02](../../context.md), [context.md#nfr-06](../../context.md), [context.md#nfr-07](../../context.md), [context.md#nfr-08](../../context.md). First, apply the F08 form grammar to `SettingsTabShell`. Second, rip out the inline-styled scaffolding from `ImportWorkflow.stories.tsx` and move it to `.jim-import-*` classes. Third, sweep every remaining `style={{...}}` literal across `src/ui/**/*.tsx` and `*.stories.tsx` and run the quality gate (typecheck, lint, format, madge, vitest, bundle size).

## Scope

In scope:

- `src/ui/SettingsTabShell.tsx` — adopt F08 form layout grammar (header, sections, footer actions). Specific concerns: main currency selector, retention days input, sample CSV download, FX retry button, log viewer hint.
- `src/ui/ImportWorkflow.stories.tsx` — remove `style={{...}}` literals from `Stepper`, `ImportPanel`, `ResultPanel`, `ValidationErrorPanel`, `TransferGatePanel`, `NoticeStack`, `StatusBar`. Replace with new classes added to `src/styles.css`: `.jim-import-stepper`, `.jim-import-stage-active`, `.jim-import-result`, `.jim-import-validation-error`, `.jim-import-transfer-gate-error`, `.jim-import-notice-stack`, `.jim-import-notice--{info,success,warn,error}`, `.jim-import-status-bar`, `.jim-import-sample-pre`, `.jim-import-demo-wrapper` (the story-only wrapper sizing).
- Notice tones derive from F01 success/warning/danger/info tokens. No magic hex.
- Sweep `grep -nE 'style=\\{\\{' src/ui/` and eliminate every match; if a sole-purpose story-wrapper sizing remains necessary, define a `.jim-sb-*` class in `styles.css`.
- Final gate:
  - `pnpm typecheck` → 0 errors.
  - `pnpm lint` → 0 warnings (CI rule per [code-style.md § Formatting](../../../../standards/code-style.md)).
  - `pnpm format --check` → clean.
  - `pnpm madge --circular src` → no cycles.
  - `pnpm vitest` → all tests pass.
  - `pnpm build` → `dist/main.js` size compared against pre-polish baseline; report delta. Pass if size ≤ 1.0 MB.

Out of scope:

- Real implementation of CSV import logic / Notice wiring — the story still simulates stages locally.
- New settings (no log-level selector, no FX provider toggle).
- Refactor of `src/import/` business logic.

## Acceptance criteria

1. `SettingsTabShell` uses `.jim-form-title`, `.jim-form-helper`, field grammar from F08; reviewer confirms it reads like the modal forms. — covers FR-11.
2. `ImportWorkflow.stories.tsx` contains zero `style={{` substrings after the change. — covers FR-11, FR-14.
3. `grep -nrE 'style=\\{\\{' src/ui` returns empty across the entire `src/ui/**` tree. — covers FR-14.
4. Notice tones in the import workflow story render via the F01 success/warning/danger/info tokens. — covers FR-11.
5. Status bar (story-level) uses `.jim-import-status-bar` and tokens; no inline hex. — covers FR-11.
6. `pnpm typecheck` → 0 errors. — covers NFR-06.
7. `pnpm lint` → 0 warnings. — covers NFR-06.
8. `pnpm format --check` → clean. — covers NFR-06.
9. `pnpm madge --circular src` → no cycles. — covers NFR-07.
10. `pnpm vitest` → all green. — covers NFR-02.
11. `pnpm build` → `dist/main.js` ≤ 1.0 MB. — covers NFR-01.
12. File-name conventions held: `kebab-case.md` docs, `camelCase.ts` modules, `PascalCase.tsx` components. — covers NFR-08.

## Dependencies

- [F01 design-tokens](../design-tokens/feature.md).
- [F08 modal-forms](../modal-forms/feature.md) — grammar reused.
- Soft deps on F03..F09 — final gate sweeps everything they shipped.
- Anchors: [context.md#fr-11](../../context.md), [context.md#fr-14](../../context.md), [context.md#nfr-01](../../context.md), [context.md#nfr-02](../../context.md), [context.md#nfr-06](../../context.md), [context.md#nfr-07](../../context.md), [context.md#nfr-08](../../context.md).

## Implementation notes

- Settings tab placement + `PluginSettingTab` host: [tech-stack.md § Platform APIs](../../../../standards/tech-stack.md).
- Build / typecheck / lint commands: [tech-stack.md § Tooling & Quality](../../../../standards/tech-stack.md) + [code-style.md § Formatting](../../../../standards/code-style.md).
- Madge circular-dep policy: [code-style.md § Imports & Module Boundaries](../../../../standards/code-style.md).
- Inline-style rule (Tailwind utilities permitted, raw `style={{...}}` not): [code-style.md § Styling](../../../../standards/code-style.md).
- Continuous improvement / final-gate pattern: [best-practices.md § Continuous Improvement](../../../../standards/best-practices.md).

## Open questions

- Whether to inline a tiny "open log viewer" button in the settings tab. Resolution: defer; logs are read via the vault file path today, sufficient for polish.
- Whether the bundle-size baseline should be committed to the repo for CI. Resolution: capture both values in the PR description; CI gate is out of scope of this polish.
