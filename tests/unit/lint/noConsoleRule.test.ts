import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';

describe('eslint no-console rule', () => {
  it('reports console.log as an error in TypeScript source', async () => {
    const eslint = new ESLint();
    const results = await eslint.lintText("console.log('debug me');\nexport const x = 1;\n", {
      filePath: 'src/example.ts',
    });

    const messages = results[0]?.messages ?? [];
    const consoleErrors = messages.filter((m) => m.ruleId === 'no-console' && m.severity === 2);
    expect(consoleErrors.length).toBeGreaterThan(0);
  });

  it('allows console.warn and console.error', async () => {
    const eslint = new ESLint();
    const results = await eslint.lintText(
      "console.warn('hi'); console.error('boom');\nexport const x = 1;\n",
      { filePath: 'src/example.ts' },
    );

    const messages = results[0]?.messages ?? [];
    const consoleProblems = messages.filter((m) => m.ruleId === 'no-console');
    expect(consoleProblems).toHaveLength(0);
  });
});
