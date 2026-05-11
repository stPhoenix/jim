# Jim — Personal Finance for Obsidian

Local-first personal finance tracking inside Obsidian. Import transactions from
CSV, track multi-currency balances with ECB FX rates, and read the dashboard —
pies for income/expense breakdowns, composed cashflow for the time series — all
stored in a single SQLite blob inside your vault. No cloud, no account, no
telemetry. Desktop only.

## Features

- CSV import with strict per-row validation (Zod) and duplicate detection.
- Multi-currency support with automatic FX backfill via [Frankfurter](https://api.frankfurter.dev)
  (ECB rates, no API key, weekend fallback to nearest prior weekday).
- Charts: expense vs income pie, expense-by-category pie, income-by-category
  pie, composed bars + line cashflow. Themed against Obsidian CSS vars.
- Accounts with opening balances and per-account colors.
- Transfer-pair classification (matched debit/credit rows treated as a single
  transfer, excluded from income/expense totals).
- Soft-delete with retention sweep — restore within N days, then purge.
- Settings panel: main currency, retention window, sample CSV download, manual
  FX retry.
- Plain Obsidian sidebar view; ribbon icon to open.

## Requirements

- Obsidian 1.5.0 or newer.
- Desktop (Windows, macOS, Linux). The plugin is marked `isDesktopOnly` — sql.js
  WASM and the binary vault writes do not run on mobile.

## Install

Manual install (until the plugin is on the Community Plugins registry):

1. Grab the latest `jim/` folder from the GitHub Releases page (or build it
   locally — see Development → Release bundle).
2. Copy the folder into your vault at `<vault>/.obsidian/plugins/jim/`. The
   folder must contain exactly these four files:
   - `main.js`
   - `manifest.json`
   - `styles.css`
   - `sql-wasm-browser.wasm`
3. In Obsidian: Settings → Community plugins → Reload, then enable **Jim**.
   Click the wallet ribbon icon to open the Finance view.

## Data location

Everything lives inside your vault — nothing leaves the disk except FX-rate
lookups against `api.frankfurter.dev`.

```
<vault>/
├── .jim/
│   ├── finance/
│   │   └── db.sqlite       SQLite blob: accounts, opening_balances, transactions, fx_rates, settings
│   └── logs/
│       ├── jim.log
│       └── jim.log.1 ... .5   rotated 1 MB × 5
├── jim/
│   └── sample.csv          written on-demand from the settings panel
└── .obsidian/plugins/jim/
    └── data.json           plugin settings (managed by Obsidian's plugin API)
```

The source of truth is `db.sqlite`. To uninstall cleanly, disable the plugin
and remove the `.jim/` folder (and `jim/sample.csv` if you downloaded it).

## Development

Prerequisites: Node 20 LTS, [pnpm](https://pnpm.io). Obsidian itself is a peer
dependency — install or symlink the plugin folder into a dev vault to test.

```bash
pnpm install
```

### Build & watch

```bash
pnpm dev:css       # watch Tailwind → styles.css
pnpm dev:js        # watch esbuild → main.js (+ copies sql-wasm-browser.wasm)
pnpm build         # one-shot production build (css + js)
```

Run `dev:css` and `dev:js` in two terminals during development. Pair with a hot
reload plugin in the dev vault to pick up rebuilt `main.js`.

### Quality gates

```bash
pnpm typecheck     # tsc --noEmit
pnpm lint          # eslint .
pnpm test          # vitest run
pnpm madge         # circular dep check
```

### Storybook

```bash
pnpm storybook         # dev server on :6006
pnpm build-storybook   # static site → storybook-static/
```

Stories live next to components (`Foo.tsx` + `Foo.stories.tsx`). Composed
dashboard and import-workflow stories under `src/ui/`.

### Release bundle

```bash
pnpm release:bundle
```

Runs `pnpm build`, then stages `main.js`, `manifest.json`, `styles.css`, and
`sql-wasm-browser.wasm` into `release/jim/`. Copy that folder into a vault's
`.obsidian/plugins/jim/`, or attach it to a GitHub Release. The `release/`
directory is gitignored.

## Project layout

See `.agent/standards/project-structure.md` for the directory map and
`.agent/standards/tech-stack.md` for the full stack.

## License

TBD.
