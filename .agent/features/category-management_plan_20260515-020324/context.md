# Context — Default Categories + Category Management Widget

## Source

Inline SRS prose (no SRS file):

> When we ask for current categories via mcp and have nothing in the db — it returns empty. And agent has to invent one, making mistakes. Let's fix it by having default set of categories and also having a widget for user to manage categories like rename, remove, add new one. Widget should be collapsible so user can hide it when he doesn't need it.

## Scope

- Persist a user-editable category list independent of the `transactions.category` column ("category catalogue").
- Seed the catalogue with the existing default set already used by the import prompt (`src/mcp/prompts/categories.default.json`, 34 entries, including `Uncategorized`).
- Expose the catalogue through the MCP `categories_existing` tool so it never returns empty when the DB is fresh.
- Provide an in-dashboard UI for the user to add, rename, and remove catalogue entries.
- Render the UI inside a collapsible section so it can be hidden when not needed.
- Cascade rename and remove operations to existing `transactions.category` values consistently (rename = SQL UPDATE; remove of an in-use category = either block or reassign to `Uncategorized`).
- Migrate existing vaults: on first load after upgrade, seed catalogue from defaults ∪ values already present in `transactions.category`.

## Out of scope

- Per-user category colours, icons, parents, or sub-categories.
- Category-level budgets or targets.
- Category translations / localization.
- Renaming `Uncategorized` (system-reserved fallback).
- Bulk recategorization UI for existing transactions beyond the rename cascade.
- Category sharing / sync across vaults.
- Changing the MCP classify protocol or `unknown-category` error code semantics — only the source of `allowedCategories` widens.

## Actors

- **Vault owner (user)** — opens the Jim FinanceView, manages the catalogue via the widget.
- **MCP client agent** — calls `categories_existing` during CSV import (`src/mcp/tools/categoriesExisting.ts`); must receive defaults when DB is empty.
- **Jim plugin runtime** — owns the catalogue store, seeds defaults on first load, persists to the existing sql.js blob.
- **CSV import pipeline** (`src/import/runImport.ts`, `src/mcp/tools/importDryRun.ts`, `src/mcp/tools/importClassifications.ts`) — reads catalogue when validating row / classification categories.

## Functional requirements

- **FR-01** — Catalogue table. `categories` table stores user-managed category entries: `name TEXT PRIMARY KEY`, `created_at TEXT NOT NULL`, `updated_at TEXT NOT NULL`, `is_system INTEGER NOT NULL DEFAULT 0` (1 only for `Uncategorized`).
- **FR-02** — Default seed. On first migration to the new schema, populate `categories` with the 34 entries of `src/mcp/prompts/categories.default.json` plus any distinct non-empty `transactions.category` values already in the DB; `Uncategorized` is flagged `is_system=1`.
- **FR-03** — `categories_existing` MCP tool returns catalogue rows (lexicographic, name-only) instead of `SELECT DISTINCT transactions.category`. Empty DB now returns ≥ 34 entries.
- **FR-04** — Add. User can add a new category from the widget; name is trimmed, max 60 chars, case-sensitive uniqueness vs existing catalogue. Duplicate or empty input shows inline error.
- **FR-05** — Rename. User can rename a non-system category. The rename runs inside a sql.js `BEGIN`/`COMMIT`: update `categories.name` + cascade `UPDATE transactions SET category = :new WHERE category = :old`.
- **FR-06** — Remove. User can remove a non-system category. If in-use by transactions, the widget prompts: (a) cancel, or (b) reassign all referencing transactions to `Uncategorized` and then delete. System category (`Uncategorized`) is never deletable; the delete control is hidden/disabled with tooltip "system category".
- **FR-07** — System category guard. The widget hides destructive controls on `is_system=1` rows. Rename is also disabled for system rows.
- **FR-08** — Usage count. The widget displays per-row count of transactions currently referencing the category (`SELECT COUNT(*) FROM transactions WHERE category = ? AND deleted_at IS NULL`).
- **FR-09** — Collapsible widget. Section header is a button that toggles open/closed; collapsed state persists across reopens of the FinanceView (Zustand UI store with `persist` middleware).
- **FR-10** — Widget location. Mounted inside the FinanceView dashboard between the filter bar and the existing widget grid (visible by default on first install, then honors persisted collapsed state).
- **FR-11** — Dashboard sync. After add/rename/remove, the FinanceView refetches (existing `refresh()` tick mechanism in `src/ui/dashboard/FinanceViewBody.tsx`) so filter chips, pies and category-based filters reflect the new catalogue immediately.
- **FR-12** — Import pipeline alignment. `categoriesExistingExec` is the single source of allowed categories for `importClassifications.ts` and `importDryRun.ts`; both keep their existing call site, no signature change.
- **FR-13** — `Uncategorized` is always present. Migration enforces it; if the user somehow deleted it (shouldn't be possible via the UI), the catalogue seeder re-inserts it on next load.
- **FR-14** — Settings tab still has no category controls — management happens in the dashboard widget. The settings tab gets one cross-link button: "Manage categories" that scrolls to / opens the widget in the FinanceView.

## Non-functional requirements

- **NFR-01** — Performance. Catalogue read for the widget ≤ 50 ms at 200 catalogue entries on a vault with 10 000 transactions. Rename cascade UPDATE acceptable up to 5 s; UI shows a busy state.
- **NFR-02** — Persistence. All catalogue changes route through `FinanceDb` and trigger its existing 2 s debounced flush + flush-on-close — no new persistence mechanism.
- **NFR-03** — Atomicity. Rename and remove-with-reassign run inside a single `BEGIN`/`COMMIT` (see `FinanceDb.transaction`); on failure the catalogue and `transactions.category` must remain consistent.
- **NFR-04** — Concurrency safety. MCP `categories_existing` reads are non-blocking; no SQL writes happen during read. Widget mutations are serialized through the same `FinanceDb` instance, so no cross-store race.
- **NFR-05** — Observability. Each mutation logs a structured event: `categories.add`, `categories.rename` (`{ from, to, txnsAffected }`), `categories.remove` (`{ name, reassigned }`). No category names at level `info`+ if user opts into PII redaction (consistent with existing logger rules in `code-style.md`).
- **NFR-06** — Accessibility. Widget controls have ARIA labels; collapsed/expanded state exposed via `aria-expanded`; inputs reachable by keyboard; matches existing `AccountMgmtPanel` pattern.
- **NFR-07** — Theme. All styles scoped under `.jim-root`; colours via Obsidian CSS vars; no hard-coded hex.
- **NFR-08** — Bundle. No new third-party dependency. Reuse `lucide-react` icons already bundled.

## Constraints

- TypeScript strict, no `any` — narrow via Zod at MCP and form boundaries.
- Persistence is the single sql.js blob at `<vault>/.jim/finance/db.sqlite` — no new files.
- Must coexist with existing migrations (`ACCOUNTS_MIGRATION` v1, `OPENING_BALANCES_MIGRATION` v2, `FX_RATES_MIGRATION` v3, `TRANSACTIONS_MIGRATION` v4). New migration must be `version: 5`.
- Recharts / chart code untouched.
- Default-categories JSON file must remain canonical — both the MCP import-prompt builder (`src/mcp/prompts/importCsv.ts:DEFAULT_CATEGORIES`) and the new seeder import the same module.
- No change to the `unknown-category` JSON-RPC error semantics; the catalogue widens the universe but does not change the contract.

## Glossary

- **Catalogue** — the new `categories` table; the canonical list of selectable category names.
- **System category** — a catalogue row with `is_system=1`. Currently only `Uncategorized`. Cannot be renamed or removed.
- **Cascade rename** — atomic rename of a catalogue row + matching SQL UPDATE on `transactions.category`.
- **Reassign** — when removing an in-use category, sets affected `transactions.category = 'Uncategorized'` inside the same transaction.
- **Usage count** — number of non-soft-deleted transactions currently referencing a category.
- **Widget** — the React component mounted in the FinanceView dashboard for managing the catalogue.
- **Catalogue store** — small zustand store wrapping the catalogue (or direct adapter; final choice in feature detail).

## Open questions

- **OQ-01** — Default-seed mode: union (defaults ∪ existing transaction categories) vs strict (defaults only, then add any in-use names later)? Working assumption: union — preserves what the user already classified.
- **OQ-02** — On remove of in-use category, default action: hard-block vs reassign-to-`Uncategorized`? Working assumption: present both choices in a confirm dialog (FR-06).
- **OQ-03** — Should rename also rewrite category strings inside per-import workdir `classifications.jsonl` files? Working assumption: no — workdirs are ephemeral; next import-dry-run will resolve against the catalogue.
- **OQ-04** — Catalogue ordering: alphabetical only, or remember a user-defined order? Working assumption: alphabetical (lexicographic), matching the current `categoriesExistingExec` output.
- **OQ-05** — Should the widget show archived/empty categories distinctly? Working assumption: no — zero usage count is shown numerically and that's enough.
- **OQ-06** — Should the FinanceView FilterBar's category chips render every catalogue entry, or only those with non-zero usage? Working assumption: keep current behaviour (only in-use, derived from `transactions.category`), so the chip strip stays meaningful; the catalogue surface is the widget.
