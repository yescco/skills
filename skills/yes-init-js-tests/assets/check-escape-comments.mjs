#!/usr/bin/env node
/**
 * Guard against newly added escape comments and test-skip/focus tokens.
 * Scans only added lines in git diff (plus full contents of untracked files)
 * so legacy brownfield comments do not block incremental work.
 *
 * Usage:
 *   node scripts/check-escape-comments.mjs
 *   node scripts/check-escape-comments.mjs --base main
 *   node scripts/check-escape-comments.mjs --files src/a.ts,src/a.test.ts
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';

const CODE_EXT_RE = /\.(?:[cm]?[jt]s|[jt]sx|vue|svelte)$/i;
const TYPE_TEST_RE = /\.test-d\.(?:[cm]?[jt]s|[jt]sx)$/i;
const TEST_FILE_RE = /(?:^|\/)(?:__tests__|tests)\/.*\.(?:test|spec)\.(?:[cm]?[jt]s|[jt]sx)$|\.(?:test|spec)\.(?:[cm]?[jt]s|[jt]sx)$|\.comp\.test\.(?:[cm]?[jt]s|[jt]sx)$|\.int\.test\.(?:[cm]?[jt]s|[jt]sx)$|\.e2e\.spec\.(?:[cm]?[jt]s|[jt]sx)$/i;
const IGNORED_PATH_RE = /(?:^|\/)(?:node_modules|dist|build|coverage|\.yes-spec|\.git)\/|(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb)$/i;
const SELF_BASENAME = 'check-escape-comments.mjs';

const COMMON_RULES = [
  { name: 'eslint-disable', re: new RegExp('eslint-' + 'disable\\b') },
  { name: '@ts-ignore', re: new RegExp('@ts-' + 'ignore\\b') },
  { name: '@ts-nocheck', re: new RegExp('@ts-' + 'nocheck\\b') },
  { name: 'v8-ignore', re: new RegExp('\\bv8\\s+' + 'ignore\\b', 'i') },
  { name: 'c8-ignore', re: new RegExp('\\bc8\\s+' + 'ignore\\b', 'i') },
  { name: 'istanbul-ignore', re: new RegExp('\\bistanbul\\s+' + 'ignore\\b', 'i') },
  { name: 'stryker-disable', re: new RegExp('\\bstryker\\s+' + 'disable\\b', 'i') },
];

const TS_EXPECT_ERROR_RE = new RegExp('@ts-' + 'expect-error\\b');
const TYPE_TEST_WHY_RE = /\/\/\s*WHY:\s*type-test\b/i;

const TEST_ONLY_SKIP_RULES = [
  { name: 'test-only-or-skip', re: /\b(?:it|test|describe|suite)\.(?:only|skip)\b/ },
  { name: 'test-focus-or-xskip', re: /\b(?:fit|fdescribe|xit|xtest|xdescribe)\s*\(/ },
];

function printHelp() {
  console.log(`Usage: node check-escape-comments.mjs [options]

Options:
  --base <ref>         Git base ref to diff against (default: HEAD)
  --files <p1,p2,...>  Scan entire specified files instead of git diff
  --help               Show this help message
`);
}

function parseArgs(argv) {
  const opts = {
    base: null,
    files: [],
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--base') {
      opts.base = argv[++i];
    } else if (arg.startsWith('--base=')) {
      opts.base = arg.slice('--base='.length);
    } else if (arg === '--files') {
      const val = argv[++i] ?? '';
      opts.files.push(...val.split(',').map((s) => s.trim()).filter(Boolean));
    } else if (arg.startsWith('--files=')) {
      const val = arg.slice('--files='.length);
      opts.files.push(...val.split(',').map((s) => s.trim()).filter(Boolean));
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }
  return opts;
}

function toPosix(p) {
  return p.replace(/\\/g, '/').replace(/^\.\//, '');
}

function shouldCheckFile(filePath) {
  const posix = toPosix(filePath);
  if (basename(posix) === SELF_BASENAME) return false;
  if (IGNORED_PATH_RE.test(posix)) return false;
  return CODE_EXT_RE.test(posix);
}

function checkLine(filePath, lineNumber, lineText, findings) {
  const posix = toPosix(filePath);
  for (const rule of COMMON_RULES) {
    if (rule.re.test(lineText)) {
      findings.push({
        file: posix,
        line: lineNumber,
        rule: rule.name,
        snippet: lineText.trim(),
      });
    }
  }

  if (TS_EXPECT_ERROR_RE.test(lineText)) {
    const isAllowed = TYPE_TEST_RE.test(posix) || TYPE_TEST_WHY_RE.test(lineText);
    if (!isAllowed) {
      findings.push({
        file: posix,
        line: lineNumber,
        rule: '@ts-expect-error',
        snippet: lineText.trim(),
      });
    }
  }

  if (TEST_FILE_RE.test(posix)) {
    for (const rule of TEST_ONLY_SKIP_RULES) {
      if (rule.re.test(lineText)) {
        findings.push({
          file: posix,
          line: lineNumber,
          rule: rule.name,
          snippet: lineText.trim(),
        });
      }
    }
  }
}

function scanFullFile(filePath, findings) {
  if (!shouldCheckFile(filePath)) return;
  const abs = resolve(filePath);
  if (!existsSync(abs)) return;
  const lines = readFileSync(abs, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    checkLine(filePath, i + 1, lines[i], findings);
  }
}

function runGit(args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function hasGitHead() {
  try {
    runGit(['rev-parse', '--verify', 'HEAD']);
    return true;
  } catch {
    return false;
  }
}

function scanUnifiedDiff(diffText, findings) {
  let currentFile = null;
  let newLineNo = 0;

  for (const rawLine of diffText.split(/\r?\n/)) {
    if (rawLine.startsWith('+++ ')) {
      const target = rawLine.slice(4).trim();
      if (target === '/dev/null') {
        currentFile = null;
      } else {
        currentFile = target.startsWith('b/') ? target.slice(2) : target;
      }
      continue;
    }

    if (rawLine.startsWith('@@ ')) {
      const match = /\+(\d+)(?:,\d+)?/.exec(rawLine);
      newLineNo = match ? Number(match[1]) : 0;
      continue;
    }

    if (!currentFile || !shouldCheckFile(currentFile)) {
      continue;
    }

    if (rawLine.startsWith('+') && !rawLine.startsWith('+++')) {
      checkLine(currentFile, newLineNo, rawLine.slice(1), findings);
      newLineNo += 1;
    } else if (!rawLine.startsWith('-')) {
      newLineNo += 1;
    }
  }
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`ERROR: ${err.message}`);
    printHelp();
    process.exit(1);
  }

  if (opts.help) {
    printHelp();
    process.exit(0);
  }

  const findings = [];
  let scannedMode = '';

  if (opts.files.length > 0) {
    scannedMode = `files (${opts.files.length})`;
    for (const file of opts.files) {
      scanFullFile(file, findings);
    }
  } else {
    scannedMode = opts.base ? `diff vs ${opts.base} + untracked` : 'diff vs HEAD + untracked';
    if (opts.base) {
      const diffText = runGit(['diff', '--unified=0', opts.base]);
      scanUnifiedDiff(diffText, findings);
    } else if (hasGitHead()) {
      const diffText = runGit(['diff', '--unified=0', 'HEAD']);
      scanUnifiedDiff(diffText, findings);
    } else {
      const cachedDiff = runGit(['diff', '--cached', '--unified=0']);
      scanUnifiedDiff(cachedDiff, findings);
    }

    const untracked = runGit(['ls-files', '--others', '--exclude-standard']);
    for (const line of untracked.split(/\r?\n/)) {
      const file = line.trim();
      if (file) scanFullFile(file, findings);
    }
  }

  if (findings.length > 0) {
    console.error(`Escape comment violations found (${findings.length}) [${scannedMode}]:`);
    for (const f of findings) {
      console.error(`${f.file}:${f.line} | ${f.rule} | ${f.snippet}`);
    }
    process.exit(1);
  }

  console.log(`OK: no escape comment violations found [${scannedMode}].`);
}

main();
