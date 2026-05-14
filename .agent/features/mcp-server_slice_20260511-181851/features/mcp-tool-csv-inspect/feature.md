# F08 — Tool `csv_inspect` + `CsvProfile` shaping

## Purpose

Read a vault-relative CSV via papaparse, derive a deterministic profile (headers, perColumn heuristics, sample rows), optionally persist `profile.json` atomically to the workdir. Lets the agent reason about a file before authoring a mapping. Covers [`context.md#fr-07`](../../context.md), [`context.md#nfr-03`](../../context.md), [`context.md#nfr-07`](../../context.md), [`context.md#nfr-08`](../../context.md).

## Scope

In scope

- Register tool `csv_inspect`, input `{ vaultRelCsvPath: string, slug?: string }`, output `CsvProfile`.
- Resolve `vaultRelCsvPath` via F05's `resolveVaultPath`; out-of-vault → `-32016 path-out-of-vault`.
- Parse with papaparse (`header: true, skipEmptyLines: 'greedy'`, no `dynamicTyping`).
- Build `CsvProfile`:
  - `headers: string[]`
  - `rowCount: number`
  - `delimiter: ',' | ';' | '\t' | '|'` — auto-detected.
  - `encoding: 'utf-8' | 'utf-16' | 'unknown'` — sniff BOM, fall back to `utf-8`.
  - `sampleRows: object[]` — first 5 + 5 random (seeded RNG so deterministic) + last 5.
  - `perColumn: Record<header, ColumnProfile>` with: `typeGuess`, `dateFormatCandidates` (date-fns format strings ranked by match ratio, only those with ≥80% match), `numericSign`, `currencyHints`, `emptyRatio`, `distinctSampleValues` (capped at 20).
- When `slug` provided, resolve workdir under `<vault>/.jim/imports/<slug>/`, write `profile.json` atomically (F05 helper).
- Wrap in `withMcpLog`.

Out of scope

- Mapping / classification (downstream features).
- Streaming for >50k rows (per code-style.md CSV section); v0 inspects up to 50k rows in one pass.

## Acceptance criteria

1. Out-of-vault path → `-32016 path-out-of-vault` (FR-07, NFR-07).
2. Two consecutive calls on the same file produce byte-equal `profile.json` (FR-07, NFR-08). Determinism includes seeded sampling.
3. `dateFormatCandidates` for a column is non-empty when ≥80% of non-empty values match a known date-fns format (FR-07).
4. `typeGuess` is one of `'date' | 'number' | 'string' | 'mixed'`. `numericSign` reflects sign distribution across non-empty values.
5. `currencyHints` lists ISO codes detected in sample values (regex over `[A-Z]{3}` + whitelist of known codes).
6. `distinctSampleValues` capped at 20 entries, preserved in CSV order of first occurrence.
7. When `slug` provided, writes `profile.json` to workdir via temp + rename + fsync (NFR-08, NFR-09).
8. Profile of a 10k-row CSV completes in < 1 s on dev hardware (NFR-03).

## Dependencies

- F05 — `resolveVaultPath`, `writeStructured`.
- F03 — auth wrapper.
- F04 — logging wrapper.
- Existing CSV stack (`papaparse` + `csvRowSchema`) per [`.agent/standards/tech-stack.md`](../../../../standards/tech-stack.md).

## Implementation notes

- Tool lives at `src/mcp/tools/csvInspect.ts` per [`.agent/standards/project-structure.md`](../../../../standards/project-structure.md).
- CSV parsing rules from [`.agent/standards/code-style.md`](../../../../standards/code-style.md) CSV section: `header: true, skipEmptyLines: 'greedy'`, no `dynamicTyping`, UTF-8 boundary check.
- `CsvProfile` + `ColumnProfile` types live in `src/mcp/types.ts` per project structure.
- date-fns format list comes from the same date helpers already used in `src/import/`.
- Seeded RNG: `mulberry32(seed = hash(headers + rowCount))` keeps sampling deterministic without runtime config.
- Framework-first per [`.agent/standards/best-practices.md`](../../../../standards/best-practices.md): papaparse for parsing, date-fns for format probing, no custom CSV state machine.

## Open questions

- Whether `dateFormatCandidates` should also surface the match-ratio numerically. Default v0: just an ordered list (highest match first). Revisit if agents need confidence.
- Whether to flag a `header: false` heuristic when the first row contains numbers. Default v0: trust `header: true` always; mismatched headers surface later as mapping errors.
