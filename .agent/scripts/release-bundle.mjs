#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, existsSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');
const releaseDir = resolve(repoRoot, 'release', 'jim');

const artefacts = ['main.js', 'manifest.json', 'styles.css', 'sql-wasm-browser.wasm'];

function run(cmd, args) {
  const r = spawnSync(cmd, args, {
    cwd: repoRoot,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${args.join(' ')} exited ${r.status}`);
  }
}

run('pnpm', ['run', 'build']);

for (const file of artefacts) {
  const src = resolve(repoRoot, file);
  if (!existsSync(src)) {
    throw new Error(`expected build artefact missing: ${file}`);
  }
}

rmSync(releaseDir, { recursive: true, force: true });
mkdirSync(releaseDir, { recursive: true });

for (const file of artefacts) {
  copyFileSync(resolve(repoRoot, file), resolve(releaseDir, file));
}

run('node', ['.agent/scripts/sync-skills.mjs']);

const manifest = JSON.parse(readFileSync(resolve(repoRoot, 'manifest.json'), 'utf8'));
console.log(
  `[release] ${manifest.id} v${manifest.version} -> release/jim/ (plugin) + release/skills/ (agent skills)`,
);
