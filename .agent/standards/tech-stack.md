# Tech Stack

Jim Obsidian plugin — personal finance tracking. Desktop-only. Local-first. TypeScript.

## Runtime & Build

| Layer           | Choice                               | Notes                                              |
| --------------- | ------------------------------------ | -------------------------------------------------- |
| Language        | TypeScript 5.x                       | Strict mode on.                                    |
| Target          | Obsidian desktop (Electron renderer) | `minAppVersion` 1.5.0 in `manifest.json`. `isDesktopOnly: true`. |
| Bundler         | esbuild                              | Obsidian plugin standard. Single `main.js` output. |
| Package manager | pnpm                                 | Faster installs, strict hoisting.                  |
| Node            | 20 LTS                               | Dev only. Runtime is Electron.                     |

## UI Layer

| Layer           | Choice                                                                  | Notes                                                                                            |
| --------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Framework       | React 18                                                                | Mount via `createRoot` inside `ItemView.onOpen`. Unmount in `onClose`.                           |
| State           | **Zustand**                                                             | Single shared store: filters (`dateRange, categories[], accounts[], currencies[], includeDeleted`) + UI flags. |
| Charts          | **Recharts**                                                            | Pies (expense vs income, expense by category, income by category) + composed cashflow (bars + line). Themed via Obsidian CSS vars. |
| Styling         | Tailwind CSS + CSS scoping                                              | Scope to plugin root (`.jim-root`) to avoid bleed. Obsidian CSS vars for theme integration.      |
| Icons           | `lucide-react`                                                          | Matches Obsidian's Lucide-based icon set.                                                        |
| Modals          | Obsidian `Modal` for txn edit and account management                    | Mount React inside the modal via portal.                                                         |

## Data Layer

| Layer            | Choice                                                                  | Notes                                                                                                                |
| ---------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Storage          | **sql.js** (SQLite compiled to WASM)                                    | Persisted as a single `.sqlite` blob in the vault. Lazy-loaded on first FinanceView open. Schema versioned via `PRAGMA user_version`. |
| Persistence path | `<vault>/.jim/finance/db.sqlite`                                        | Read/write via `Vault` binary file APIs. Debounced save (2s after last mutation) + flush on view close / unload.     |
| CSV parsing      | **papaparse**                                                           | Header row required, fixed schema (8 columns). Per-row validation via Zod.                                           |
| Validation       | **Zod**                                                                 | One schema per boundary input (CSV row, edit form, settings).                                                        |
| Dates            | **date-fns**                                                            | All dates stored as ISO `yyyy-mm-dd` strings; arithmetic via date-fns.                                               |
| FX provider      | **Frankfurter** (`https://api.frankfurter.dev/v1`)                      | Free, no API key, ECB rates, range endpoint, weekend fallback to nearest prior weekday. Abstracted behind `FxProvider`. |
| FX cache         | sqlite table `fx_rates(date, base, quote, rate, fetched_at)`            | Backfilled on import for missing `(date, currency)` pairs. Manual retry on import failure.                          |

## Platform APIs

| API                                              | Use                                                                                            |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `Plugin`                                         | Lifecycle (`onload`, `onunload`). Register views, commands, ribbon icon.                       |
| `ItemView`                                       | `FinanceView` sidebar.                                                                         |
| `WorkspaceLeaf`                                  | Open dashboard in the right sidebar.                                                           |
| `Vault` (binary file APIs)                       | Read/write the sqlite blob and sample CSV; CSV import from user-selected file.                 |
| `Modal`                                          | Txn edit form, account management.                                                             |
| `Notice` + `addStatusBarItem`                    | User-visible errors, import progress, FX backfill status.                                      |
| `PluginSettingTab`                               | Settings UI (main currency, retention days, sample CSV download, FX retry).                    |
| `loadData` / `saveData`                          | Plugin config mirror (non-source-of-truth).                                                    |

## Storage Layout

```
<vault>/.jim/
├── config.json           # plugin settings mirror (non-secret)
├── finance/
│   ├── db.sqlite         # sql.js blob: accounts, opening_balances, transactions, fx_rates, settings
│   └── sample.csv        # downloadable sample (FR-IMPORT-01)
└── logs/
    ├── jim.log
    └── jim.log.1 ... .5  # rotated 1MB × 5
```

Source of truth lives in `db.sqlite`. `config.json` is a mirror for inspection / portability of non-secret settings.

## Testing

| Layer                  | Tool                | Notes                                                                  |
| ---------------------- | ------------------- | ---------------------------------------------------------------------- |
| Unit                   | **Vitest**          | Pure logic: CSV row validation, dedup hashing, FX conversion, balance computation, filter reducers, transfer-pair validation. |
| Mock HTTP              | **`msw`**           | Fixture Frankfurter server for FX provider tests.                      |
| Integration (DB)       | Vitest + sql.js     | In-memory sql.js Database for migration + query tests.                 |
| Manual smoke           | Dev vault           | Per-release checklist: import → dashboard → edit → soft delete → restore → currency switch. |

## Tooling & Quality

| Tool                          | Use                                                                    |
| ----------------------------- | ---------------------------------------------------------------------- |
| ESLint + `@typescript-eslint` | Lint.                                                                  |
| Prettier                      | Format.                                                                |
| `tsc --noEmit`                | Type check in CI.                                                      |
| `obsidian-typings`            | Extended type defs beyond official `obsidian` package where needed.    |
| Hot reload (dev)              | `esbuild --watch` + Obsidian plugin reloader plugin for the dev vault. |
| `madge`                       | Circular-dep detection in CI.                                          |

## Dependencies — Production

```
react, react-dom
zustand
recharts
papaparse
zod
date-fns
sql.js                       # SQLite WASM
lucide-react
obsidian  (peer / external)
```

## Dependencies — Dev

```
typescript
esbuild
vitest
msw
@types/react, @types/react-dom, @types/node
@types/papaparse
eslint, @typescript-eslint/*
prettier
obsidian  (types)
builtin-modules  (esbuild externals)
madge
```

## Externals (not bundled)

`obsidian`, `electron`, Node built-ins. Configured in esbuild `external` list.

## Bundle Budget

Target < 1.0 MB minified `main.js`. Heavy hitters: React (~130 KB), Recharts (~90 KB tree-shaken), sql.js JS shim (~50 KB; WASM excluded — see below), papaparse (~45 KB), Zustand (~3 KB), date-fns (per-function imports). Tree-shake Recharts — import per-component (`recharts/lib/chart/PieChart`, etc.) to avoid pulling the full barrel.

sql.js WASM (~1 MB) is **not** counted in the main bundle. It is loaded on demand on first FinanceView open via dynamic `import()` and a fetched `.wasm` artifact bundled alongside `main.js`.

## Open Decisions

- Locale source for number / date formatting: Obsidian setting vs OS vs explicit plugin setting. Defer to v1 polish.
- Whether to surface a "FX rate inspector" UI for transparency / debugging.
- Whether opening-balance entries are restricted to the account's primary currency or any currency. (Current draft: any.)
- Recharts vs uPlot revisit if cashflow rendering > 50 ms at 24-month range with 10k txns.
