// For more info, see https://github.com/storybookjs/eslint-plugin-storybook#configuration-flat-config-format
import storybook from 'eslint-plugin-storybook';

import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      'main.js',
      'node_modules/',
      'coverage/',
      'dist/',
      'release/',
      'storybook-static/',
      '!.storybook/',
    ],
  },
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/no-explicit-any': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['obsidian'],
              message: 'Domain modules must not import obsidian. Restrict to UI/adapter layers.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/main.ts', 'src/ui/**/*.{ts,tsx}', 'src/adapters/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
    },
  },
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },
  {
    files: [
      'esbuild.config.mjs',
      'vitest.config.ts',
      '*.config.{js,cjs,mjs,ts}',
      '.agent/scripts/**/*.{js,cjs,mjs,ts}',
    ],
    rules: {
      'no-console': 'off',
    },
  },
  storybook.configs['flat/recommended'],
);
