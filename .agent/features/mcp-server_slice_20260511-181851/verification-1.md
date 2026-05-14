# Verification — iteration 1

## Check 1 — Coverage forward (every FR / NFR → ≥1 feature)

Source requirement IDs are FR-01..FR-24 and NFR-01..NFR-11 from [`context.md`](context.md).

| Requirement | Features                     |
| ----------- | ---------------------------- |
| FR-01       | F02                          |
| FR-02       | F01                          |
| FR-03       | F01, F03                     |
| FR-04       | F02                          |
| FR-05       | F01                          |
| FR-06       | F06                          |
| FR-07       | F08                          |
| FR-08       | F07                          |
| FR-09       | F05, F09                     |
| FR-10       | F10                          |
| FR-11       | F11                          |
| FR-12       | F12                          |
| FR-13       | F13                          |
| FR-14       | F05, F14                     |
| FR-15       | F16                          |
| FR-16       | F15                          |
| FR-17       | F15                          |
| FR-18       | F05                          |
| FR-19       | F03, F10, F11, F12, F13, F14 |
| FR-20       | F04, F13                     |
| FR-21       | F04                          |
| FR-22       | F17                          |
| FR-23       | F13                          |
| FR-24       | F01                          |
| NFR-01      | F02                          |
| NFR-02      | F02                          |
| NFR-03      | F08                          |
| NFR-04      | F12                          |
| NFR-05      | F13                          |
| NFR-06      | F01, F02                     |
| NFR-07      | F05, F08, F09                |
| NFR-08      | F05, F08, F12                |
| NFR-09      | F05, F10, F11                |
| NFR-10      | F01, F04                     |
| NFR-11      | F02, F03                     |

Every FR-_ / NFR-_ row has ≥1 feature.

**Result:** PASS

## Check 2 — Coverage backward (every feature → ≥1 requirement)

Every row in [`features-index.md`](features-index.md) has a non-empty `covers` column (verified by inspection).

**Result:** PASS

## Check 3 — Dependency DAG

- F01 ← (none)
- F02 ← F01
- F03 ← F02
- F04 ← F02
- F05 ← F03
- F06 ← F03, F04
- F07 ← F03, F04
- F08 ← F05, F03, F04
- F09 ← F05, F03, F04
- F10 ← F09, F05
- F11 ← F07, F09, F05
- F12 ← F10, F11, F08
- F13 ← F12
- F14 ← F05
- F15 ← F02
- F16 ← F15, F14
- F17 ← F06, F07, F08, F09, F10, F11, F12, F13, F14, F15, F16

No cycles; every referenced ID is defined; rows in topological order.

**Result:** PASS

## Check 4 — UI docs present

Only F01 has `ui-needed: yes`. [`features/mcp-settings-and-auth/ui.md`](features/mcp-settings-and-auth/ui.md) exists and is non-empty (119 lines).

**Result:** PASS

## Check 4a — Storybook coverage

`ui.md` `## Storybook` lists `MCPSection` + optional `MCPSectionTokenRow` with stories at `src/ui/MCPSection.stories.tsx` / `MCPSectionTokenRow.stories.tsx`. State-machine states (`Disabled`, `Enabling`, `Running`, `Stopping`, `Regenerating`, `ErrorPort`, `TokenVisible`, `CopyToast`) each map to ≥1 listed variant.

**Result:** PASS

## Check 5 — Outline integrity

Links inside [`outline.md`](outline.md):

- [context.md](context.md) — exists.
- [features-index.md](features-index.md) — exists.
- 17 `features/<slug>/feature.md` links — all exist (verified via `ls features/*/feature.md`).
- 1 `features/mcp-settings-and-auth/ui.md` — exists.

**Result:** PASS

## Check 6 — Section completeness

Every `feature.md` contains `## Purpose`, `## Scope`, `## Acceptance criteria`, `## Dependencies`, `## Implementation notes`, `## Open questions`, all filled with substantive content (verified by inspection of each file).

**Result:** PASS

## Check 7 — No duplication in Implementation notes (link-only; paragraphs > 60 words flagged)

Spot-grep across all 17 `feature.md` `## Implementation notes` sections:

- F01..F14, F16, F17 — every paragraph is link + one-sentence annotation, all ≤ 60 words.
- **F15 — flagged.** The "Framework-first" paragraph in `features/mcp-prompt-import-csv/feature.md` is ~95 words. It does not restate content from `.agent/standards/*` (it links to `best-practices.md` and discusses SDK quirks + SRS §9.2), but exceeds the 60-word threshold.

**Result:** FAIL — see Gaps.

## Check 8 — External link resolution

Every relative link inside `## Implementation notes` and `## Dependencies` resolves under `/home/bs/PycharmProjects/jim/.agent/`:

- `../../../../standards/tech-stack.md` → `.agent/standards/tech-stack.md` (exists).
- `../../../../standards/code-style.md` → exists.
- `../../../../standards/best-practices.md` → exists.
- `../../../../standards/project-structure.md` → exists.
- `../../context.md` → workspace context (exists).
- `../../../../srs/mcp-server.md` referenced only from `context.md` (`../../srs/mcp-server.md` relative to context.md = `.agent/srs/mcp-server.md`, exists).

**Result:** PASS

## Verdict: FAIL

## Gaps

- **Gap-7-1** — Check 7, `features/mcp-prompt-import-csv/feature.md` `## Implementation notes`: the "Framework-first" paragraph is ~95 words, exceeding the 60-word flag threshold. Remediation: split into two shorter bullets — (a) one-line framework-first reminder linking to `best-practices.md`, (b) one-line note covering SDK token-syntax flexibility while keeping the "one-pass, no recursion" call-out, with a separate `## Open questions` entry already covering the SDK-syntax question.
