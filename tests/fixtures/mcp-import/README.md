# MCP import smoke fixture

`sample.csv` is the canonical CSV the end-to-end MCP import test drives through every tool in F06-F16.

Scenario:

- 20 data rows.
- Custom (non-canonical) headers: `trans_date / memo / amount / curr / acct` — exercises the F10 ImportMapping renaming path.
- Two currencies (EUR + USD) — exercises FX backfill across multiple `(date, currency)` pairs in F12 / F13.
- Dedup against existing DB: tests pre-seed a DB transaction matching row 1 (`2026-01-02,Coffee shop,-4.50,EUR,Card`) and assert F12 reports it under `dupRows`. The CSV itself has no intra-batch duplicates — the existing pipeline (`src/import/runImport`) doesn't intra-CSV dedup, so an intra-batch dup would trip a UNIQUE constraint on commit.
- One transfer pair: row 8 (`Transfer to savings,-500.00,Bank`) and row 9 (`Transfer from main,500.00,Savings`) — opposite-sign halves on the same date across two accounts; exercises the existing transfer-pair detection in `src/transfers/`.

Date format = `yyyy-MM-dd` (canonical ISO).
Mapping fixture posted by the test maps these onto the canonical CSV columns and selects `amountSign: 'as-is'`.
