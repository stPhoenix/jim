# Code Style

Conventions tuned to stack: TypeScript 5 strict, React 18, Obsidian plugin, Zustand, Recharts, papaparse, Zod, sql.js, date-fns, esbuild, Vitest, Tailwind.

## TypeScript

- `"strict": true`. No `any`. Use `unknown` at boundaries, narrow with Zod.
- No `enum`. Use `as const` string literal unions.
- `import type` for type-only imports. Keeps esbuild tree-shaking tight.
- No default exports. Named exports only — better rename refactors, better tree-shaking.
- Prefer `type` aliases for unions/intersections; `interface` for object shapes extended across modules.
- `readonly` on public fields and array params when not mutated.
- Avoid `!` non-null assertion. Narrow with guards or throw explicit.
- Path alias `@/*` → `src/*`. Configure in `tsconfig.json` and esbuild.
- File names: `camelCase.ts` for modules, `PascalCase.tsx` for React components, `kebab-case.md` for docs.
- One public class/component per file. Helpers colocated below it.

## Zod

- One Zod schema per boundary input (CSV row, edit form, settings, FX response). `z.infer` the TS type — no dual declaration.
- Describe fields with `.describe(...)` for self-documenting error messages.
- Reject at boundary: `schema.parse()` in adapter / import layer, not deep inside core.
- Reuse schemas from a `schemas/` module; never redefine same shape twice.
- For partial / optional CSV columns (`transaction_id`, `transfer_id`), use `z.string().trim().default('')` then check non-empty in business rules.

## React 18

- Function components only. No class components.
- Hooks order: `useState` → `useRef` → derived consts → `useMemo` → `useCallback` → `useEffect`.
- Rules of hooks enforced by ESLint `react-hooks/exhaustive-deps`. Do not suppress without comment citing reason.
- Lift state only when shared. Colocate otherwise.
- `useEffect` cleanup mandatory for subscriptions, timers, Obsidian event listeners.
- Stable props: wrap inline objects/functions in `useMemo`/`useCallback` when passed to memoized children (Recharts chart components).
- `key` must be stable id, never array index for reorderable lists.
- Portals for modals — don't nest inside chart tree.

## Zustand

- One store per bounded concern (e.g. `useFinanceFilterStore`, `useUiStore`). Do not pile unrelated slices into one mega-store.
- Always select with a narrow selector: `useStore(s => s.dateRange)`, never `const s = useStore()`. Broad reads cause needless re-renders.
- For multi-field reads use `useShallow` (or `shallow` equality) to keep reference stability.
- Mutations live as actions inside the store definition; components do not call `setState` ad hoc from outside.
- No `setState` from inside `useEffect` without a guard — derive instead.
- Never read store state from inside the store's own action via the hook; use `get()` from the store factory.
- `persist` middleware only for cross-session UI prefs (last selected date preset, expanded sections). Source-of-truth data lives in sql.js.

## Recharts

- Import per-component from subpaths (`recharts/lib/chart/PieChart`, `recharts/lib/component/Tooltip`, etc.) — not the root barrel. Tree-shaking is mandatory for the bundle budget.
- Wrap each chart in a `React.memo` component receiving already-shaped props. Do not compute series inside the chart component.
- Color tokens come from a `chartTheme` module that resolves Obsidian CSS vars (`var(--text-normal)`, `var(--background-secondary)`, etc.) — never hard-coded hexes.
- Tooltip / Legend formatters: pure functions defined module-scope, not inline arrow functions, to keep re-renders cheap.
- All click handlers go through the Zustand filter store — Recharts handlers never own filter state.
- Use `ResponsiveContainer` for layout; never read viewport dimensions manually.

## CSV (papaparse)

- Parse with `header: true, skipEmptyLines: 'greedy'`. Never trust `dynamicTyping`; coerce in Zod.
- Validate every row through one shared Zod schema (`csvRowSchema`). Reject the whole import on any failure (FR-IMPORT-04) with row-level error reporting (row number, field, reason).
- Streaming (`step` callback) only when row count exceeds 50k; below that, parse synchronously and validate in a single pass.
- Never mutate parsed rows; produce new normalized objects in a separate transform layer.
- Encoding is UTF-8; reject other encodings at the file-pick boundary with a clear `Notice`.

## sql.js / SQLite

- Wrap the `Database` instance in a typed `FinanceDb` module. UI and stores never call `db.exec` / `db.run` directly.
- Schema lives in `migrations/` as an ordered array of `{ version, up(db) }`. Migrate by reading `PRAGMA user_version` and applying any newer entries inside a single transaction; bump `user_version` at the end.
- Always use prepared statements (`db.prepare(...)`); free them in `finally`. Never interpolate user values into SQL strings.
- Mutations bump an in-memory `dirty` flag and schedule a debounced (2s) flush via the shared `debounce` util. Flush is also forced on view close and plugin unload.
- Persistence: serialize via `db.export()` → `Uint8Array` → `vault.adapter.writeBinary(path, bytes)`. Never call `app.vault.adapter` outside the `FinanceDb` module — go through it.
- Lazy-load sql.js: `await import('sql.js')` on first FinanceView open, not at plugin `onload`. Cache the initialized module across opens.
- Never hold a sql.js `Statement` across an `await` on unrelated work — bind, step, free synchronously within one logical op.
- Wrap multi-statement mutations (e.g. transfer pair update, soft-delete cascade) in `BEGIN` / `COMMIT`.

## Obsidian Plugin Patterns

- All lifecycle wiring in `main.ts` `onload`; tear down in `onunload`. Every `registerEvent` / `addCommand` auto-cleaned by Obsidian — use it, don't hand-roll.
- React roots: mount in `ItemView.onOpen`, `root.unmount()` in `onClose`. Never leak roots across view reopens.
- Never touch `app.vault.adapter` directly outside the `FinanceDb` / file-IO module.
- `Notice` for user-visible errors. `Logger` for everything else.
- No synchronous FS in hot paths — Obsidian API is async; respect it.

## Async & Concurrency

- `AbortController` per in-flight request (FX fetches). Pass `signal` to `fetch` and downstream.
- No unhandled promise rejections — every `async` call either awaited, `.catch(logger.error)`, or fire-and-log.
- FIFO via explicit queue module, not ad-hoc `Promise` chains (FX backfill batching).
- Timeouts explicit on every `fetch`. No bare network calls.
- Debounce DB flush and filter-driven recomputation with a single shared `debounce` util — don't re-roll.

## Error Handling

- Fail fast at boundaries (Zod parse, CSV read, FX response). Panic-worthy invariants: `throw new Error` with context string.
- Adapters catch platform errors and surface typed `Result<T, E>`. Core modules trust inputs.
- Every `catch` either handles, re-throws with added context, or logs at `error`. Never swallow silent.
- Release resources (sql.js statements, AbortControllers) in `finally`.

## Logging

- `Logger` levels: `debug | info | warn | error`. No `console.log` in committed code.
- Structured key/value: `logger.info("import.csv", { rows, durationMs })`.
- No PII or txn content in logs above debug level. Amounts, descriptions, account names → debug only.

## Styling (Tailwind + Obsidian)

- Tailwind utilities primary. Custom CSS only when utilities insufficient.
- Scope all styles under plugin root class (`.jim-root`, plus feature-scoped `.jim-finance-root` if needed) to prevent bleed.
- Use Obsidian CSS vars (`var(--text-normal)`, `var(--background-primary)`) over hard-coded colors.
- No `!important` except overriding Obsidian built-ins with a comment citing why.
- Account colors: store as Obsidian-compatible CSS color strings; resolve once into a memoized lookup, not inline per render.

## Testing (Vitest + msw)

- Test file next to source: `foo.ts` → `foo.test.ts` under `tests/unit/` mirror tree.
- Pure logic → unit tests. HTTP boundaries (Frankfurter) → `msw` fixtures.
- Arrange / Act / Assert blocks separated by blank lines.
- No real network, no real clock (`vi.useFakeTimers`).
- For sql.js tests, instantiate an in-memory DB per test; never share state across tests.
- Snapshot tests only for stable structural output (e.g. CSV validation error reports). Never for chart DOM.

## Imports & Module Boundaries

Layer rule: UI → State (Zustand) → Domain (pure logic) → Adapters (FinanceDb, FxProvider, CsvImporter) → Platform (Obsidian, fetch, sql.js).

- Domain modules import zero platform APIs. Enforce with ESLint `no-restricted-imports`.
- UI components never import `sql.js`, `papaparse`, or call `fetch` directly — go through the adapter.
- Zustand stores never import Obsidian APIs.
- No circular deps. Detect with `madge` in CI.
- Barrel `index.ts` only at layer boundaries, not per subfolder (keeps esbuild fast).

## Comments & Docs

- Default: no comment. Well-named identifier beats comment.
- Comment only non-obvious WHY: invariant, workaround, perf constraint, Obsidian quirk, FX rounding choice.
- No JSDoc on internal functions. Public interfaces (FxProvider, FinanceDb) get one-line `description` per public method.
- No task / PR references in comments — those rot.

## Formatting

- Prettier owns formatting. Do not hand-format.
- 2-space indent, semicolons on, single quotes, trailing commas `all`, line width 100.
- ESLint + `@typescript-eslint` strict preset. Warnings fail CI.

## Commits

- Conventional Commits: `feat:`, `fix:`, `refactor:`, `chore:`, `docs:`, `test:`.
- Subject ≤ 50 chars, imperative. Body explains WHY, not WHAT.
- One logical change per commit. No drive-by reformats.
