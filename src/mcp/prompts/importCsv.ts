import { z } from 'zod';
import templateBody from './importCsv.template.md';
import defaultCategoriesJson from './categories.default.json';
import { JIM_MCP_API_VERSION, toolMeta } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';

export const IMPORT_CSV_PROMPT_NAME = 'import_csv';

export const DEFAULT_CATEGORIES: ReadonlyArray<string> = Object.freeze([
  ...(defaultCategoriesJson as readonly string[]),
]);

const SUBSTITUTION_RE = /\{\{(\w+)\}\}/g;

export interface ImportCsvPromptArgs {
  readonly csv_path: string;
  readonly categories?: string;
}

export function getTemplateBody(): string {
  return templateBody;
}

export function buildCategoriesBlock(categoriesArg: string | undefined): string {
  const items =
    categoriesArg === undefined || categoriesArg.trim().length === 0
      ? DEFAULT_CATEGORIES
      : dedupePreserveOrder(
          categoriesArg
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.length > 0),
        );
  return items.map((c) => `- ${c}`).join('\n');
}

function dedupePreserveOrder(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const it of items) {
    if (seen.has(it)) continue;
    seen.add(it);
    out.push(it);
  }
  return out;
}

export function renderImportCsvPrompt(args: ImportCsvPromptArgs): string {
  const csv_path = args.csv_path;
  const categories_block = buildCategoriesBlock(args.categories);
  return getTemplateBody().replace(SUBSTITUTION_RE, (full, key: string) => {
    if (key === 'csv_path') return csv_path;
    if (key === 'categories_block') return categories_block;
    return full;
  });
}

export function importCsvPromptConfig(): Record<string, unknown> {
  return {
    title: 'import_csv',
    description:
      'CSV-import workflow prompt for Jim. Drives the agent through inspect → map → classify → dryrun → commit.',
    argsSchema: {
      csv_path: z
        .string()
        .min(1)
        .describe('Path to the CSV file (absolute filesystem path or vault-relative).'),
      categories: z
        .string()
        .optional()
        .describe('Optional comma-separated override of the default category picklist.'),
    },
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importCsvPromptHandler(): (args: ImportCsvPromptArgs) => unknown {
  return (args) => {
    const rendered = renderImportCsvPrompt(args);
    return {
      description: 'Jim CSV import — workflow instructions.',
      messages: [
        {
          role: 'user' as const,
          content: { type: 'text' as const, text: rendered },
        },
      ],
    };
  };
}

export function registerImportCsvPrompt(server: JimMcpServer): void {
  server.registerPrompt(
    IMPORT_CSV_PROMPT_NAME,
    importCsvPromptConfig(),
    importCsvPromptHandler() as (...args: unknown[]) => unknown,
  );
}
