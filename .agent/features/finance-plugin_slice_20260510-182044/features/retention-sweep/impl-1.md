# Impl iteration 1 — F17 retention-sweep

## Summary

Pure `runRetentionSweep({ db, transactions, retentionDays, now?, logger })` iterates `transactions WHERE deleted_at IS NOT NULL AND now - deleted_at > retentionDays` and hard-deletes each in one `db.transaction(...)`. Wired into `JimPlugin.onload` with a 5 s `window.setTimeout` delay (cleared on unload). Settings tab "Run retention sweep now" button surfaces a Notice with the count.

## Files touched

- `src/retention/retentionSweep.ts` — implementation.
- `src/retention/index.ts` — re-exports.
- `src/main.ts` — `runRetentionSweep` instance method + 5 s on-load timer (registered for cleanup) + manual settings handler.
- `src/ui/JimSettingTab.ts` — handler interface gains `onRetentionSweep`.
- `src/ui/SettingsTabShell.tsx` — adds Retention section + button + busy/sweep guard.
- `src/ui/SettingsTabShell.stories.tsx` — story args include `onRetentionSweep` mock.

## Tests added or updated

- `tests/unit/retention/retentionSweep.test.ts` — covers AC1 (>retention threshold removed), AC2 (under threshold preserved), AC3 (deleted_at=null untouched), AC4 (single dirty flip).

## Addressed gaps from previous iteration

Not applicable.

## Deviations from feature.md

- AC5 (Notice "Removed N transactions") wired through main.ts; Notice surface uses `notify(...)` from F02. Verified by reading the code, not gated by an automated test (would need a Notice mock + DOM environment in vitest).
- `DEFAULT_RETENTION_DAYS = 90` in `src/main.ts`; F28 will surface this in settings.

## Assumptions

- Single user; sweeping during normal use is safe (no cross-process locks).

## Open questions

OQ-05 resolved upstream (on-load + 5 s).
