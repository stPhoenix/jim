import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const mdAsText = {
  name: 'md-as-text',
  load(id: string): string | null {
    if (!id.endsWith('.md')) return null;
    const content = readFileSync(id, 'utf8');
    return `export default ${JSON.stringify(content)};`;
  },
};

export default defineConfig({
  plugins: [mdAsText],
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
    passWithNoTests: true,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      obsidian: path.resolve(__dirname, 'tests/mocks/obsidian.ts'),
    },
  },
});
