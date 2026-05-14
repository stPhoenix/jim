# Phase: finish (commit + done)

## Work

### 1. Commit

Call `import_commit({ slug })`. This is confirmation-gated — the host prompts the user.

- On deny: stop. `state.md` stays at `dryrun`. No further log lines are written.
- On allow: the tool advances `state.md` to `commit` then `done`, writes `result.json`, and appends two lines to `decisions.md` (`commit — enter: import_commit`, then `done — done: inserted=N, skipped=N, failed=N, fx=<status>, durationMs=N`).

### 2. Write `result.md`

After `import_commit` returns success, write `result.md` to the workdir using the layout in `import_overview`. Summarize the same fields in human-readable form.

### 3. Report + offer cleanup

- Report final summary to the user in chat: counts (inserted / skipped / failed), FX status, workdir path (`<vault>/jim/imports/<slug>/`).
- Ask: "Delete the workdir now? It holds the import scratchpad. Keep it for an audit trail; otherwise it can go."
  - **Yes** → call `import_cleanup_workdir({ slug })`. Host prompts for confirmation; on allow, workdir is removed.
  - **No** → leave it. The user can delete via Obsidian's file explorer anytime.

## After

Confirm `phase` is **`done`** via `import_get_state({ slug })` and `result.json` exists in the workdir (host file tool). The import is finished. Don't re-run without an explicit user request.

## On tool error

`import_commit` is the only mutating tool here; treat any error as a hard stop and surface to the user. The server has already written `state.md phase=error` + `lastError` and appended a `failed:` line to `decisions.md`. Follow `import_errors` for the code-specific recovery. Re-enter finish only after the user re-confirms.
