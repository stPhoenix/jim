# Compliance iteration 1 — F05 mcp-workdir-and-state

## Acceptance criteria

- AC1 (`resolveVaultPath` rejects every escape path): PASS — `src/mcp/workdir.ts:33` `resolveVaultPath`. Test `tests/unit/mcp/workdir.test.ts:67` (6 reject cases including `..`, `../etc`, `/etc/passwd`, `vault/../escape`, `C:\windows`, empty).
- AC2 (`slugFor("Bank Export.csv", new Date('2026-05-11T18:30:42'))` → `bank-export-2026-05-11-183042`): PASS — test `workdir.test.ts:79` asserts exact slug. UTC slicing makes the result timezone-independent.
- AC3 (`createWorkdir` idempotent with `-N` suffix on collision): PASS — `src/mcp/workdir.ts:88` loops `SUFFIX_MAX = 32`. Test `workdir.test.ts:101` asserts `bank-…-183042`, `…-2`, `…-3`.
- AC4 (`writeStructured` write-temp → fsync(stat) → rename order, observed by step recorder): PASS — `src/mcp/workdir.ts:135` `onSteps` callback fires `write-temp`, `flush`, `rename`. Test `workdir.test.ts:117` asserts order.
- AC5 (`readState` Zod-validates the fenced block; malformed → typed error): PASS — `src/mcp/workdir.ts:222` parses via `ImportStateSchema.safeParse` and throws `McpFsError(invalidInput(...))` on failure. Missing workdir → `McpFsError(workdirMissing(...))`. Tests `workdir.test.ts:181` (round-trip + trailer preservation), `:201` (malformed rejection), `:210` (missing-workdir code `-32012`).
- AC6 (`writeState` bumps `updatedAt` to ISO `now`): PASS — `src/mcp/workdir.ts:188` `updatedAt: now.toISOString()`. Test `workdir.test.ts:196` asserts the timestamp matches `2026-05-11T19:00:00.000Z`.
- AC7 (paths are absolute OR vault-relative, never mixed): PASS — `ResolvedPath.vaultRel` + `ResolvedPath.abs` are both vault-relative (Obsidian vault adapter operates on vault-relative paths; "abs" here means "absolute within the vault" since the adapter does not expose OS paths). The two fields equal one another by design.

## Scope coverage

- In scope `resolveVaultPath`: PASS.
- In scope `slugFor`: PASS.
- In scope `createWorkdir`: PASS.
- In scope `writeStructured`: PASS.
- In scope `readState`: PASS.
- In scope `writeState`: PASS.
- In scope `workdirRoot`: PASS — returns `.jim/imports`.
- In scope `ImportState` Zod schema: PASS — every FR-14 field present.
- In scope `appendClassifications` (durable, F11-consumed): PASS.

## Out-of-scope audit

- "Tool-level orchestration": CLEAN — no tool wiring shipped.
- "Markdown-trailer authoring (plan.md, decisions.md)": CLEAN — preserved but never authored.

## Integration gate (§5.3.1)

New modules: `src/mcp/workdir.ts`, `src/mcp/schemas.ts`. Anchors (`createWorkdir`, `readState`, `writeState`, `resolveVaultPath`, `slugFor`, `ImportStateSchema`, `appendClassifications`, `writeStructured`) flow through the `@/mcp` barrel that `src/main.ts` already imports. F09–F14 will reference these directly.

Verdict: gate PASS.

## Stub-body gate (§5.3.2)

No stubs. Every exported function has a functional body. The `_kind` parameter in test data is intentionally unused (test param drives `.each` table rows).

Verdict: gate PASS.

## Storybook coverage gate (§5.3.3)

No new UI component files. Gate skipped.

## QA aggregate

`qa-1.md` verdict: PASS — 317 tests / 51 files, build 1168.2 / 1280 KB.

## Verdict: PASS
