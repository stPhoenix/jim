import { JIM_MCP_API_VERSION, type McpLog, toolMeta, withMcpLog } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';

export const CATEGORIES_EXISTING_NAME = 'categories_existing';

export interface CategoriesQueryDb {
  list(): ReadonlyArray<{ name: string }>;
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
  const source = await deps.db();
  const rows = source.list();
  const set = new Set<string>();
  for (const row of rows) {
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (name === '') continue;
    set.add(name);
  }
  const categories = Array.from(set).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return { categories };
}

export function categoriesExistingConfig(): Record<string, unknown> {
  return {
    title: 'categories_existing',
    description:
      'Returns the user-managed category catalogue (lexicographically sorted). Always includes the bundled defaults plus any user-added categories.',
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
