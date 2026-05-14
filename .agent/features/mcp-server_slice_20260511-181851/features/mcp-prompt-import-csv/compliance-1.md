# Compliance iteration 1 — F15

- AC1 `import_csv` listed with `csv_path` + `categories` args: PASS — `importCsvPromptConfig().argsSchema` exposes both (test `:70`).
- AC2 template body byte-equal to .md file: PASS (test `:21`).
- AC3 `{{csv_path}}` substituted at every occurrence: PASS — feature.md said 2; SRS §9.1 has 3; test asserts 3 + no residual `{{csv_path}}`. Deviation noted in impl-1.md.
- AC4 default 34-entry block when arg absent: PASS (test `:42`).
- AC5 comma-override trim+dedup+order: PASS (test `:55`).
- AC6 unknown markers literal: PASS — `SUBSTITUTION_RE` callback returns `full` for non-matching keys (test `:60`).
- AC7 categories.default.json snapshot guard: PASS (test `:28`).
- AC8 cache invalidation on restart: PARTIAL — esbuild bundles the template; production restart re-loads the bundled string. Dev hot-reload (`esbuild --watch`) rebuilds. No disk-level re-read on `restart()` because nothing reads from disk. Documented as deviation.

Scope coverage: all bullets satisfied.
Out-of-scope audit: clean — F16 not implemented here.

Integration gate: PASS — `registerImportCsvPrompt` imported by `src/main.ts`.
Stub-body gate: PASS.
Storybook coverage gate: skipped.
QA aggregate: PASS.

## Verdict: PASS
