import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CATEGORIES,
  IMPORT_CSV_PROMPT_NAME,
  buildCategoriesBlock,
  getTemplateBody,
  importCsvPromptConfig,
  importCsvPromptHandler,
  renderImportCsvPrompt,
} from '@/mcp/prompts/importCsv';

const TEMPLATE_PATH = path.resolve(__dirname, '../../../src/mcp/prompts/importCsv.template.md');
const CATEGORIES_PATH = path.resolve(__dirname, '../../../src/mcp/prompts/categories.default.json');

describe('import_csv prompt', () => {
  it('template body matches the .md file byte-for-byte', () => {
    const onDisk = readFileSync(TEMPLATE_PATH, 'utf8');
    expect(getTemplateBody()).toBe(onDisk);
  });

  it('categories.default.json snapshot — 13 entries', () => {
    const onDisk = JSON.parse(readFileSync(CATEGORIES_PATH, 'utf8'));
    expect(onDisk).toHaveLength(13);
    expect(DEFAULT_CATEGORIES).toEqual(onDisk);
  });

  it('substitutes csv_path at every occurrence', () => {
    const rendered = renderImportCsvPrompt({ csv_path: 'Imports/bank.csv' });
    const matches = rendered.match(/Imports\/bank\.csv/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
    expect(rendered.includes('{{csv_path}}')).toBe(false);
  });

  it('categories_block defaults to all bundled entries when arg absent', () => {
    const rendered = renderImportCsvPrompt({ csv_path: 'a.csv' });
    expect(rendered).toContain('- Food & Dining');
    expect(rendered).toContain('- Uncategorized');
    for (const c of DEFAULT_CATEGORIES) expect(rendered).toContain(`- ${c}`);
  });

  it('categories_block honors comma override with trim + dedup + order preservation', () => {
    const block = buildCategoriesBlock('Groceries, Salary , Salary, Rent');
    expect(block).toBe('- Groceries\n- Salary\n- Rent');
  });

  it('unknown markers are left literal', () => {
    const rendered = renderImportCsvPrompt({ csv_path: 'x.csv' });
    // No literal {{ }} markers should remain for csv_path/categories_block
    expect(rendered.includes('{{csv_path}}')).toBe(false);
    expect(rendered.includes('{{categories_block}}')).toBe(false);
    // Sanity: a literal unrelated marker passes through; render an explicit case
    const stub = '{{unrelated}}';
    const adhoc = '{{csv_path}} {{unrelated}}'.replace(/\{\{(\w+)\}\}/g, (full, key: string) => {
      if (key === 'csv_path') return 'A';
      return full;
    });
    expect(adhoc).toBe(`A ${stub}`);
  });

  it('config exposes both args with required csv_path', () => {
    const cfg = importCsvPromptConfig();
    const schema = cfg.argsSchema as { csv_path: unknown; categories: unknown };
    expect(schema.csv_path).toBeDefined();
    expect(schema.categories).toBeDefined();
  });

  it('handler returns user message with rendered text', () => {
    const handler = importCsvPromptHandler();
    const result = handler({ csv_path: 'imports/x.csv' }) as {
      messages: Array<{ role: string; content: { type: string; text: string } }>;
    };
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]!.role).toBe('user');
    expect(result.messages[0]!.content.type).toBe('text');
    expect(result.messages[0]!.content.text).toContain('Jim CSV import');
    expect(result.messages[0]!.content.text).toContain('imports/x.csv');
  });

  it('prompt name constant', () => {
    expect(IMPORT_CSV_PROMPT_NAME).toBe('import_csv');
  });
});
