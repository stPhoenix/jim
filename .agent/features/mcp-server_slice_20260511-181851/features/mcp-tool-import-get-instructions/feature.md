# F16 — Tool `import_get_instructions`

## Purpose

Fallback tool for hosts without `prompts/list` support: returns the same source-of-truth template body that backs the `import_csv` MCP prompt, optionally with an appended live `state.md` machine block for resume. Covers [`context.md#fr-15`](../../context.md).

## Scope

In scope

- Register tool `import_get_instructions`, input `{ slug?: string }`, output `{ instructions: string }`.
- Read the cached template from F15 (same in-memory string the prompt uses).
- When `slug` provided:
  - Resolve workdir via F05; if missing, still return the base text (do not error) but include a fallback warning line — see OQ.
  - Append the fenced `jim-state` block read from `state.md` (via F05's `readState` + a serialiser that re-emits the fenced block exactly as it sits in `state.md`).
- Wrap in `withMcpLog`.

Out of scope

- Re-running the SDK substitution (the template returned here is intentionally the **un-substituted** source-of-truth body — same string the prompt uses pre-substitution, since hosts without prompt support also lack the substitution machinery).

## Acceptance criteria

1. With no `slug`, returns `{ instructions: <template body byte-equal to SRS §9.1> }` (FR-15).
2. With `slug` referring to a live workdir, the returned string ends with the fenced `jim-state` block as read from disk; round-tripping through F14 yields the same `ImportState` (FR-15).
3. With `slug` referring to a missing workdir, returns the base template plus a single appended warning line `> jim-state: workdir <slug> not found` (chosen default — see OQ below).
4. The instructions text is byte-identical to the body returned by the `import_csv` prompt **modulo SDK arg substitution** (FR-15) — a unit test diff-asserts.

## Dependencies

- F15 — cached template body.
- F14 — `readState` for the appended block.
- F05 — workdir resolution.
- F03, F04 — auth + logging.

## Implementation notes

- Tool at `src/mcp/tools/importInstructions.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md). (Project structure §file-layout lists tools under `src/mcp/tools/`; F16's file slot is unnamed in the SRS file layout — see SRS §15. The implementor may also fold this into `src/mcp/prompts/importCsv.ts` since both share the cached body.)
- Use the F15 cache directly (avoid re-reading the file) per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md) DRY.

## Open questions

- Behaviour when `slug` is provided but the workdir is missing — return base body + warning vs `-32012`. SRS does not specify. Default chosen above (warning-only); revisit if hosts complain.
