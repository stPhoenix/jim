import skillBody from './import-csv/SKILL.md';
import { JIM_MCP_API_VERSION, toolMeta } from '@/mcp/logging';
import type { JimMcpServer } from '@/mcp/server';

export const IMPORT_CSV_QUICKSTART_PROMPT_NAME = 'import_csv_quickstart';

const FRONTMATTER_RE = /^---\n[\s\S]*?\n---\n/;

export function getSkillBody(): string {
  return skillBody;
}

export function getSkillPromptBody(): string {
  return skillBody.replace(FRONTMATTER_RE, '').trimStart();
}

export function importCsvQuickstartPromptConfig(): Record<string, unknown> {
  return {
    title: 'import_csv_quickstart',
    description:
      'Compact starter for the Jim CSV import workflow. Tells the agent which MCP tool to call first and how to fetch per-phase instructions via get_instructions.',
    argsSchema: {},
    _meta: toolMeta({ since: JIM_MCP_API_VERSION }),
  };
}

export function importCsvQuickstartPromptHandler(): () => unknown {
  return () => ({
    description: 'Jim CSV import — compact quickstart.',
    messages: [
      {
        role: 'user' as const,
        content: { type: 'text' as const, text: getSkillPromptBody() },
      },
    ],
  });
}

export function registerImportCsvQuickstartPrompt(server: JimMcpServer): void {
  server.registerPrompt(
    IMPORT_CSV_QUICKSTART_PROMPT_NAME,
    importCsvQuickstartPromptConfig(),
    importCsvQuickstartPromptHandler() as (...args: unknown[]) => unknown,
  );
}
