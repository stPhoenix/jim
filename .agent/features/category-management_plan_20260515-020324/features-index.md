# Features index

Ordered slices for sequential implementation. Each row implements a disjoint, deployable subset; later rows depend only on earlier rows.

| # | id | slug | name | purpose | deps | ui-needed | priority | covers |
|---|----|------|------|---------|------|-----------|----------|--------|
| 1 | F01 | category-catalogue-schema | Category catalogue schema & adapter | Add `categories` SQL table (migration v5), seed defaults ∪ in-use names on first run, expose a typed `CategoriesAdapter` (list / add / rename / remove with cascade). | — | no | high | FR-01, FR-02, FR-04, FR-05, FR-06, FR-07, FR-13, NFR-02, NFR-03, NFR-05 |
| 2 | F02 | categories-mcp-tool | `categories_existing` MCP tool reads catalogue | Switch `categoriesExistingExec` to read from `CategoriesAdapter` so the MCP tool never returns empty; downstream import tools keep current call sites. | F01 | no | high | FR-03, FR-12, NFR-04 |
| 3 | F03 | categories-widget | Collapsible category-management widget | Mount a React widget inside the FinanceView dashboard for add / rename / remove with usage counts, system-category guards, and a collapsible header whose state persists. Wire to dashboard refresh. | F01 | yes | high | FR-04, FR-05, FR-06, FR-07, FR-08, FR-09, FR-10, FR-11, FR-14, NFR-01, NFR-06, NFR-07, NFR-08 |

## Coverage table

| Requirement | Features |
|-------------|----------|
| FR-01 | F01 |
| FR-02 | F01 |
| FR-03 | F02 |
| FR-04 | F01, F03 |
| FR-05 | F01, F03 |
| FR-06 | F01, F03 |
| FR-07 | F01, F03 |
| FR-08 | F03 |
| FR-09 | F03 |
| FR-10 | F03 |
| FR-11 | F03 |
| FR-12 | F02 |
| FR-13 | F01 |
| FR-14 | F03 |
| NFR-01 | F03 |
| NFR-02 | F01 |
| NFR-03 | F01 |
| NFR-04 | F02 |
| NFR-05 | F01 |
| NFR-06 | F03 |
| NFR-07 | F03 |
| NFR-08 | F03 |

## Notes

- Topological order — F01 owns the schema and adapter; F02 swaps the MCP tool's data source (atomic, isolated); F03 builds the UI on top of F01's adapter and is the only feature with new UI.
- F01 is shippable alone but invisible to the user; F02 is the smallest user-visible behaviour win (agent no longer hallucinates categories); F03 is the management surface.
- Priorities all `high` — every slice corresponds to a stated requirement in the inline SRS prose.
