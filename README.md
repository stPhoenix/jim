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
- Six selectable chart palettes (Cool Vivid, Forest & Steel, Pastel Plate,
  Rainbow, Mono Ocean, Sunset) with income / expense / net role mapping.
- Accounts with opening balances and per-account colors. Full account
  management modal — create, archive, edit colors and opening balances.
- Transaction edit modal with Zod-validated form for amount, category,
  description, transfer pairing.
- Category catalogue panel — add, rename, and remove categories with live usage
  counts; system rows guarded, removal cascades to an "Uncategorized" fallback.
- Bulk edit modal — select multiple transactions and set category, account, or
  type in one commit, with paired-transfer conflict resolution (skip / unlink).
- Transfer-pair classification (matched debit/credit rows treated as a single
  transfer, excluded from income/expense totals) plus a transfer-pair prompt
  for unmatched rows.
- Suggested transfers panel — heuristic engine surfaces likely debit/credit
  pairs ranked by confidence (High / Medium / Low) with link, skip, or
  pick-other actions; matching window configurable (0–30 days) in settings.
- Soft-delete with retention sweep — restore within N days, then purge.
  Sweep runs automatically on plugin load and can be triggered manually.
- FX rate inspector modal — view cached rates, debug conversions, manually
  retry failed backfills.
- Notifications panel surfaces import / FX / retention events inside the view.
- Settings panel: main currency, retention window, chart palette, transfer-
  suggestion window, sample CSV download, manual FX retry, account management
  entry, FX inspector entry, MCP server controls.
- Sidebar view via the wallet ribbon icon. Command palette entries: **Jim —
  Finance Dashboard** and **Import CSV**.
- **Local MCP server** (Model Context Protocol over HTTP) for driving
  CSV imports from an AI assistant (Claude Code, Claude Desktop, etc.). Off by
  default; toggle from settings. Bearer-token auth, configurable port, copy-
  pasteable client config snippet, regeneratable token. Bundled `jim-import-
  csv` skill and phased prompt guide the assistant through inspect → heal →
  map → classify → dry-run → commit, with workdir state persisted under
  `jim/imports/<id>/` so runs resume across sessions.
- Structured logging to `<vault>/.jim/logs/jim.log` (rotated 1 MB × 5) with
  redaction at INFO+ — no amounts, descriptions, or account names leak above
  debug level.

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

## MCP server (optional)

Jim ships a local Model Context Protocol server so you can drive CSV imports
from an MCP-compatible AI assistant. Useful when you want help normalising a
messy bank export, classifying transactions, or resuming a multi-step import
across sessions.

Enable it from **Settings → Jim → MCP server**:

1. Toggle the server on. Jim picks a free port and generates a bearer token.
2. Copy the generated client config snippet — it contains the URL
   (`http://127.0.0.1:<port>/mcp`) and the bearer header.
3. Paste the snippet into your MCP client (Claude Code, Claude Desktop, etc.).
4. In your assistant, ask it to import a CSV. The bundled `jim-import-csv`
   skill walks it through the phased workflow (`inspect → heal → map →
   classify → dry-run → commit`). Workdir state persists at
   `<vault>/jim/imports/<id>/` so the assistant can resume after a restart.

Security notes:

- Bound to `127.0.0.1` only — never exposed on the network.
- Bearer token required on every request; tokens can be regenerated (this
  invalidates existing host configs).
- Off by default. No data leaves your machine via this channel.

### `jim-import-csv` skill

The skill (`src/mcp/prompts/skills/import-csv/SKILL.md`) is the entry point for
the AI assistant. Two ways to use it:

- **Over MCP** — the server exposes it as the `import_csv_quickstart` prompt.
  Any MCP client that lists prompts will pick it up automatically once
  connected. The agent fetches the body, then calls `get_instructions({ name:
  'import_phase_<n>' })` to pull each phase slice on demand.
- **As a file** — `pnpm sync-skills` copies `SKILL.md` to
  `release/skills/jim/import-csv/SKILL.md`. Drop that folder into your
  agent's skill directory (e.g. `~/.claude/skills/jim/import-csv/` for Claude
  Code) so the assistant can auto-trigger it on phrases like "import this CSV
  into Jim".

The skill itself does not orchestrate the import — it tells the agent which
MCP tool to call first, how to fetch per-phase instructions, when to spawn
batched classification subagents, and how to resume after a restart or healed
regression. State (`state.md`, `decisions.md`) is server-owned; the only
durable artefacts the agent writes are `plan.md` and `result.md`.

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
│   ├── sample.csv          written on-demand from the settings panel
│   └── imports/
│       └── <id>/           MCP import workdirs: state.md, decisions.md, plan.md, classifications
└── .obsidian/plugins/jim/
    └── data.json           plugin settings (managed by Obsidian's plugin API), incl. MCP port/token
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
