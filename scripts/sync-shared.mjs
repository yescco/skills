#!/usr/bin/env node
/**
 * Sync shared reference docs from `shared/` into each skill's `references/` directory
 * as physical files (no symlinks) so `npx skills add --skill <name>` is 100% self-contained
 * across Windows/macOS/Linux and both remote & local installs.
 *
 * Usage:
 *   node scripts/sync-shared.mjs          # sync all shared references
 *   node scripts/sync-shared.mjs --check  # verify zero drift (exit 1 on drift)
 */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, '..');
const SHARED_DIR = join(REPO_ROOT, 'shared');
const SKILLS_DIR = join(REPO_ROOT, 'skills');

const SYNC_MAP = {
  'public-boundary.md': [
    'yes-setup-js-tests',
    'yes-spec',
    'yes-tdd-by-spec',
    'yes-tdd',
    'yes-backfill-tests',
    'yes-code-review',
  ],
  'anti-fake-test.md': [
    'yes-setup-js-tests',
    'yes-tdd-by-spec',
    'yes-tdd',
    'yes-backfill-tests',
    'yes-code-review',
  ],
};

const isCheckMode = process.argv.includes('--check');

function normalizeLF(text) {
  return text.replace(/\r\n/g, '\n');
}

function buildSyncedContent(filename, sourceContent) {
  const banner =
    `<!-- AUTO-SYNCED FROM shared/${filename} — DO NOT EDIT DIRECTLY. ` +
    `Edit shared/${filename} and run \`node scripts/sync-shared.mjs\`. -->\n\n`;
  return banner + normalizeLF(sourceContent);
}

let hasDrift = false;
let syncedCount = 0;

for (const [filename, targetSkills] of Object.entries(SYNC_MAP)) {
  const srcPath = join(SHARED_DIR, filename);
  if (!existsSync(srcPath)) {
    console.error(`Missing source file: shared/${filename}`);
    process.exit(1);
  }
  const expected = buildSyncedContent(filename, readFileSync(srcPath, 'utf8'));

  for (const skill of targetSkills) {
    const destPath = join(SKILLS_DIR, skill, 'references', filename);
    const relDest = `skills/${skill}/references/${filename}`;
    const actual = existsSync(destPath) ? normalizeLF(readFileSync(destPath, 'utf8')) : null;

    if (actual === expected) {
      continue;
    }

    if (isCheckMode) {
      hasDrift = true;
      console.error(`DRIFT: ${relDest} is ${actual === null ? 'missing' : 'out of sync with shared/' + filename}`);
    } else {
      mkdirSync(dirname(destPath), { recursive: true });
      writeFileSync(destPath, expected, 'utf8');
      syncedCount += 1;
      console.log(`SYNCED: ${relDest}`);
    }
  }
}

if (isCheckMode) {
  if (hasDrift) {
    console.error('\nRun `node scripts/sync-shared.mjs` to fix drift.');
    process.exit(1);
  }
  console.log('OK: all shared references are in sync.');
} else {
  console.log(`Done. Updated ${syncedCount} file(s).`);
}
