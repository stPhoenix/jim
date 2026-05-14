import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  IMPORT_CSV_QUICKSTART_PROMPT_NAME,
  getSkillBody,
  getSkillPromptBody,
  importCsvQuickstartPromptConfig,
  importCsvQuickstartPromptHandler,
} from '@/mcp/prompts/skills/importCsv';

const SKILL_SRC = path.resolve(__dirname, '../../../src/mcp/prompts/skills/import-csv/SKILL.md');

describe('import_csv_quickstart prompt + skill', () => {
  it('skill body matches its on-disk source', () => {
    const onDisk = readFileSync(SKILL_SRC, 'utf8');
    expect(getSkillBody()).toBe(onDisk);
  });

  it('skill has YAML frontmatter with name + description', () => {
    const body = getSkillBody();
    expect(body.startsWith('---\n')).toBe(true);
    expect(body).toContain('name: jim-import-csv');
    expect(body).toContain('description:');
  });

  it('prompt body strips frontmatter', () => {
    const body = getSkillPromptBody();
    expect(body.startsWith('---')).toBe(false);
    expect(body).toContain('Jim — CSV import quickstart');
  });

  it('prompt body references the first MCP call agents should make', () => {
    const body = getSkillPromptBody();
    expect(body).toContain("get_instructions({ name: 'import_overview' })");
    expect(body).toContain('import_get_state');
  });

  it('handler returns user message with stripped body', () => {
    const handler = importCsvQuickstartPromptHandler();
    const result = handler() as {
      messages: Array<{ role: string; content: { type: string; text: string } }>;
    };
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]!.role).toBe('user');
    expect(result.messages[0]!.content.type).toBe('text');
    expect(result.messages[0]!.content.text).toBe(getSkillPromptBody());
  });

  it('config exposes empty argsSchema (no parameters)', () => {
    const cfg = importCsvQuickstartPromptConfig();
    expect(cfg.argsSchema).toEqual({});
  });

  it('prompt name constant', () => {
    expect(IMPORT_CSV_QUICKSTART_PROMPT_NAME).toBe('import_csv_quickstart');
  });
});
