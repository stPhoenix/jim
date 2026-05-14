import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';

export const CATEGORIES_EXISTING_NAME = 'categories_existing';

const SQL = `SELECT DISTINCT category FROM transactions ORDER BY category`;

export interface CategoriesQueryDb {
  all<T>(sql: string): T[];
}

export interface CategoriesExistingDeps {
  readonly db: () => Promise<CategoriesQueryDb>;
  readonly mcpLog: McpLog;
}

export interface CategoriesExistingResult {
  readonly categories: string[];
}

export async function categoriesExistingExec(
  deps: CategoriesExistingDeps,
): Promise<CategoriesExistingResult> {
  const db = await deps.db();
  const rows = db.all<{ category: string | null }>(SQL);
  const set = new Set<string>();
  for (const row of rows) {
    const cat = typeof row.category === 'string' ? row.category : '';
    if (cat === '' || cat === null) continue;
    set.add(cat);
  }
  const categories = Array.from(set).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { categories };
}

export function categoriesExistingConfig(): Record<string, unknown> {
  return {
    title: 'categories_existing',
    description:
      'Returns the set of distinct category values currently present in the transactions table (lexicographically sorted, NULL/empty filtered).',
    inputSchema: {},
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function categoriesExistingHandler(deps: CategoriesExistingDeps): () => Promise<unknown> {
  return async () => {
    return withMcpLog(deps.mcpLog, CATEGORIES_EXISTING_NAME, async () => {
      const result = await categoriesExistingExec(deps);
      return {
        content: [{ type: 'text', text: JSON.stringify(result) }],
        structuredContent: result,
      };
    });
  };
}

export function registerCategoriesExistingTool(
  server: JimMcpServer,
  deps: CategoriesExistingDeps,
): void {
  server.registerTool(
    CATEGORIES_EXISTING_NAME,
    categoriesExistingConfig(),
    categoriesExistingHandler(deps),
  );
}
