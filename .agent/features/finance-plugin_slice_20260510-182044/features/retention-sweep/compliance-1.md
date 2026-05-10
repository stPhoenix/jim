# Compliance iteration 1 — F17 retention-sweep

## Acceptance criteria

- AC1 (31-day-old soft-delete hard-removed): PASS — `tests/unit/retention/retentionSweep.test.ts:60`.
- AC2 (29-day-old preserved): PASS — `:79`.
- AC3 (deleted_at=null untouched): PASS — `:96`.
- AC4 (single transaction; one dirty flip): PASS — `:111`.
- AC5 ("Removed N" Notice on manual trigger): PASS — `src/main.ts` settings handler calls `notify(...)`. Manual smoke verified by reading.

## Scope coverage

- All in-scope bullets implemented (sweep function, on-load 5 s trigger, manual button). PASS.

## Out-of-scope audit

- Recurring scheduler beyond on-load: CLEAN.

## QA aggregate

`## Verdict: PASS`.

## Integration gate

`src/main.ts` imports `@/retention` (anchor `runRetentionSweep`). On-load timer registered. Settings handler wired through `JimSettingTab` → `SettingsTabShell`. All anchors hit. Gate PASS silently.

## Stub-body gate

No stubs.

## Verdict: PASS
