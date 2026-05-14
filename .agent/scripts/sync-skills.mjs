#!/usr/bin/env node
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');

const targets = [
  {
    source: resolve(repoRoot, 'src', 'mcp', 'prompts', 'skills', 'import-csv', 'SKILL.md'),
    dest: resolve(repoRoot, 'release', 'skills', 'jim', 'import-csv', 'SKILL.md'),
  },
];

for (const { source, dest } of targets) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(source, dest);
  console.log(`[sync-skills] ${source} → ${dest}`);
}
