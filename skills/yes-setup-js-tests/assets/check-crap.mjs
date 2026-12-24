#!/usr/bin/env node
/**
 * Compute function-level CRAP scores by combining TypeScript AST cyclomatic
 * complexity with Istanbul coverage data (`coverage/coverage-final.json`).
 *
 * Formula: CRAP(m) = comp(m)^2 * (1 - cov(m))^3 + comp(m)
 *
 * Usage:
 *   node scripts/check-crap.mjs --changed
 *   node scripts/check-crap.mjs --files src/utils/pricing.ts,src/utils/cart.ts
 *   node scripts/check-crap.mjs --changed --base main --threshold 30
 *   node scripts/check-crap.mjs --files src/a.ts --coverage coverage/coverage-final.json
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const SOURCE_EXT_RE = /\.(?:[cm]?[jt]s|[jt]sx|vue)$/i;
const TEST_FILE_RE = /(?:^|\/)(?:__tests__|tests)\/|\.(?:test|spec|test-d)\.(?:[cm]?[jt]s|[jt]sx)$/i;
const IGNORED_PATH_RE = /(?:^|\/)(?:node_modules|dist|build|coverage|scripts|\.yes-spec|\.git|\.stryker-tmp|playwright-report|test-results)\/|\.d\.[cm]?ts$|\.config\.[cm]?[jt]s$/i;

function printHelp() {
  console.log(`Usage: node check-crap.mjs [options]

Options:
  --coverage <path>     Istanbul coverage-final.json path (default: coverage/coverage-final.json)
  --threshold <number>  Maximum allowed CRAP score per function (default: 30)
  --files <p1,p2,...>   Target production files (repeatable or comma-separated)
  --changed             Check git-changed and untracked production files
  --base <ref>          Git base ref for --changed (default: HEAD)
  --root <dir>          Project root directory (default: process.cwd())
  --help                Show this help message
`);
}

function parseArgs(argv) {
  const opts = {
    coverage: 'coverage/coverage-final.json',
    threshold: 30,
    files: [],
    changed: false,
    base: null,
    root: process.cwd(),
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      continue;
    } else if (arg === '--help' || arg === '-h') {
      opts.help = true;
    } else if (arg === '--changed') {
      opts.changed = true;
    } else if (arg === '--coverage') {
      opts.coverage = argv[++i];
    } else if (arg.startsWith('--coverage=')) {
      opts.coverage = arg.slice('--coverage='.length);
    } else if (arg === '--threshold') {
      opts.threshold = Number(argv[++i]);
    } else if (arg.startsWith('--threshold=')) {
      opts.threshold = Number(arg.slice('--threshold='.length));
    } else if (arg === '--base') {
      opts.base = argv[++i];
    } else if (arg.startsWith('--base=')) {
      opts.base = arg.slice('--base='.length);
    } else if (arg === '--root') {
      opts.root = argv[++i];
    } else if (arg.startsWith('--root=')) {
      opts.root = arg.slice('--root='.length);
    } else if (arg === '--files') {
      const value = argv[++i] ?? '';
      opts.files.push(...value.split(',').map((s) => s.trim()).filter(Boolean));
      while (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
        const nextVal = argv[++i];
        opts.files.push(...nextVal.split(',').map((s) => s.trim()).filter(Boolean));
      }
    } else if (arg.startsWith('--files=')) {
      const value = arg.slice('--files='.length);
      opts.files.push(...value.split(',').map((s) => s.trim()).filter(Boolean));
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!Number.isFinite(opts.threshold) || opts.threshold <= 0) {
    throw new Error(`Invalid --threshold value: ${opts.threshold}`);
  }

  return opts;
}

function toPosix(p) {
  return p.replace(/\\/g, '/');
}

function normalizeAbsKey(p, baseDir = process.cwd()) {
  const normalized = toPosix(resolve(baseDir, p));
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

function isProductionSource(relPath) {
  const posix = toPosix(relPath).replace(/^\.\//, '');
  if (!SOURCE_EXT_RE.test(posix)) return false;
  if (IGNORED_PATH_RE.test(posix)) return false;
  if (TEST_FILE_RE.test(posix)) return false;
  return true;
}

async function loadTypeScript(rootDir) {
  try {
    const req = createRequire(join(rootDir, 'package.json'));
    const resolved = req.resolve('typescript');
    const mod = await import(pathToFileURL(resolved).href);
    return mod.default ?? mod;
  } catch {
    try {
      const mod = await import('typescript');
      return mod.default ?? mod;
    } catch {
      console.error(
        'ERROR: Could not load `typescript`. Install `typescript` in the target project before running check-crap.mjs.',
      );
      process.exit(1);
    }
  }
}

function runGit(args, cwd) {
  return execFileSync('git', ['-c', 'core.quotepath=false', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function hasGitHead(cwd) {
  try {
    runGit(['rev-parse', '--verify', 'HEAD'], cwd);
    return true;
  } catch {
    return false;
  }
}

function collectChangedFiles(rootDir, baseRef) {
  const files = new Set();

  if (baseRef) {
    const out = runGit(['diff', '--relative', '--name-only', '--diff-filter=ACMR', baseRef], rootDir);
    for (const line of out.split(/\r?\n/)) {
      if (line.trim()) files.add(line.trim());
    }
  } else if (hasGitHead(rootDir)) {
    const diffHead = runGit(['diff', '--relative', '--name-only', '--diff-filter=ACMR', 'HEAD'], rootDir);
    for (const line of diffHead.split(/\r?\n/)) {
      if (line.trim()) files.add(line.trim());
    }
  } else {
    const cached = runGit(['diff', '--relative', '--cached', '--name-only', '--diff-filter=ACMR'], rootDir);
    for (const line of cached.split(/\r?\n/)) {
      if (line.trim()) files.add(line.trim());
    }
    const unstaged = runGit(['diff', '--relative', '--name-only', '--diff-filter=ACMR'], rootDir);
    for (const line of unstaged.split(/\r?\n/)) {
      if (line.trim()) files.add(line.trim());
    }
  }

  const untracked = runGit(['ls-files', '--others', '--exclude-standard'], rootDir);
  for (const line of untracked.split(/\r?\n/)) {
    if (line.trim()) files.add(line.trim());
  }

  return [...files].filter((f) => isProductionSource(f));
}

function getScriptKind(ts, filePath, langHint = '') {
  const lower = filePath.toLowerCase();
  const lang = langHint.toLowerCase();
  if (lower.endsWith('.tsx') || lang === 'tsx') return ts.ScriptKind.TSX;
  if (lower.endsWith('.jsx') || lang === 'jsx') return ts.ScriptKind.JSX;
  if (lower.endsWith('.js') || lower.endsWith('.mjs') || lower.endsWith('.cjs') || lang === 'js') {
    return ts.ScriptKind.JS;
  }
  return ts.ScriptKind.TS;
}

function extractVueScripts(sourceText) {
  const blocks = [];
  const re = /<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(sourceText)) !== null) {
    const attrs = match[1] ?? '';
    const content = match[2] ?? '';
    const langMatch = /\blang\s*=\s*["']?([a-z0-9]+)["']?/i.exec(attrs);
    const openTagEnd = match.index + '<script'.length + attrs.length + 1;
    const prefix = sourceText.slice(0, openTagEnd);
    const startLineOffset = prefix.split(/\r?\n/).length - 1;
    blocks.push({
      code: content,
      lang: langMatch ? langMatch[1] : 'js',
      lineOffset: startLineOffset,
    });
  }
  return blocks;
}

function isFunctionLikeNode(ts, node) {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node)
  );
}

function inferFunctionName(ts, node) {
  if (ts.isConstructorDeclaration(node)) return 'constructor';
  if (node.name && ts.isIdentifier(node.name)) return node.name.text;
  if (node.name && ts.isStringLiteral(node.name)) return node.name.text;
  if (node.name && ts.isPrivateIdentifier(node.name)) return node.name.text;

  const parent = node.parent;
  if (parent) {
    if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (ts.isPropertyAssignment(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (ts.isPropertyDeclaration(parent) && ts.isIdentifier(parent.name)) {
      return parent.name.text;
    }
    if (ts.isBinaryExpression(parent) && parent.right === node) {
      return parent.left.getText();
    }
  }
  return '<anonymous>';
}

function computeCyclomaticComplexity(ts, fnNode) {
  if (!fnNode.body) return 1;
  let complexity = 1;

  const DECISION_BINARY_OPS = new Set([
    ts.SyntaxKind.AmpersandAmpersandToken,
    ts.SyntaxKind.BarBarToken,
    ts.SyntaxKind.QuestionQuestionToken,
    ts.SyntaxKind.AmpersandAmpersandEqualsToken,
    ts.SyntaxKind.BarBarEqualsToken,
    ts.SyntaxKind.QuestionQuestionEqualsToken,
  ]);

  function walk(node) {
    if (node !== fnNode && isFunctionLikeNode(ts, node)) {
      return;
    }
    if (
      ts.isIfStatement(node) ||
      ts.isForStatement(node) ||
      ts.isForInStatement(node) ||
      ts.isForOfStatement(node) ||
      ts.isWhileStatement(node) ||
      ts.isDoStatement(node) ||
      ts.isCatchClause(node) ||
      ts.isConditionalExpression(node) ||
      ts.isCaseClause(node)
    ) {
      complexity += 1;
    } else if (ts.isBinaryExpression(node) && DECISION_BINARY_OPS.has(node.operatorToken.kind)) {
      complexity += 1;
    }
    ts.forEachChild(node, walk);
  }

  walk(fnNode.body);
  return complexity;
}

function collectFunctionsFromBlock(ts, filePath, code, langHint, lineOffset) {
  const sf = ts.createSourceFile(
    filePath,
    code,
    ts.ScriptTarget.Latest,
    true,
    getScriptKind(ts, filePath, langHint),
  );
  const fns = [];

  function visit(node) {
    if (isFunctionLikeNode(ts, node) && node.body) {
      const startPos = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      const endPos = sf.getLineAndCharacterOfPosition(node.getEnd());
      fns.push({
        name: inferFunctionName(ts, node),
        startLine: startPos.line + 1 + lineOffset,
        endLine: endPos.line + 1 + lineOffset,
        complexity: computeCyclomaticComplexity(ts, node),
      });
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return fns;
}

function extractFunctionsFromFile(ts, absPath) {
  const sourceText = readFileSync(absPath, 'utf8');
  if (absPath.toLowerCase().endsWith('.vue')) {
    const blocks = extractVueScripts(sourceText);
    const fns = [];
    for (const block of blocks) {
      const virtualName = `${absPath}.${block.lang}`;
      fns.push(...collectFunctionsFromBlock(ts, virtualName, block.code, block.lang, block.lineOffset));
    }
    return fns;
  }
  return collectFunctionsFromBlock(ts, absPath, sourceText, '', 0);
}

function computeFunctionCoverage(covEntry, fn) {
  if (!covEntry) return 0;

  let total = 0;
  let covered = 0;

  const stmtMap = covEntry.statementMap ?? {};
  const stmtHits = covEntry.s ?? {};
  for (const [id, loc] of Object.entries(stmtMap)) {
    const sLine = loc?.start?.line;
    const eLine = loc?.end?.line ?? sLine;
    if (sLine == null) continue;
    if (sLine >= fn.startLine && eLine <= fn.endLine) {
      total += 1;
      if ((stmtHits[id] ?? 0) > 0) covered += 1;
    }
  }

  const branchMap = covEntry.branchMap ?? {};
  const branchHits = covEntry.b ?? {};
  for (const [id, bInfo] of Object.entries(branchMap)) {
    const loc = bInfo?.loc;
    const sLine = loc?.start?.line;
    const eLine = loc?.end?.line ?? sLine;
    if (sLine == null) continue;
    if (sLine >= fn.startLine && eLine <= fn.endLine) {
      const hits = branchHits[id] ?? [];
      for (const hitCount of hits) {
        total += 1;
        if (hitCount > 0) covered += 1;
      }
    }
  }

  if (total > 0) {
    return covered / total;
  }

  // Fallback to Istanbul fnMap match when statement/branch span is empty
  const fnMap = covEntry.fnMap ?? {};
  const fnHits = covEntry.f ?? {};
  for (const [id, info] of Object.entries(fnMap)) {
    const declStart = info?.decl?.start?.line ?? info?.loc?.start?.line;
    if (declStart != null && Math.abs(declStart - fn.startLine) <= 1) {
      return (fnHits[id] ?? 0) > 0 ? 1 : 0;
    }
  }

  return 0;
}

function computeCrapScore(complexity, coverage) {
  const uncovered = 1 - Math.max(0, Math.min(1, coverage));
  return complexity * complexity * uncovered * uncovered * uncovered + complexity;
}

async function main() {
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

  const rootDir = resolve(opts.root);
  const ts = await loadTypeScript(rootDir);

  let targetRelFiles = [];
  if (opts.files.length > 0) {
    targetRelFiles = opts.files
      .map((f) => (isAbsolute(f) ? relative(rootDir, f) : f))
      .map(toPosix);
  } else if (opts.changed) {
    targetRelFiles = collectChangedFiles(rootDir, opts.base);
    if (targetRelFiles.length === 0) {
      console.log('OK: 0 changed production files detected; CRAP check skipped.');
      process.exit(0);
    }
  } else {
    console.error('ERROR: Specify either --changed or --files <path1,path2,...>.');
    printHelp();
    process.exit(1);
  }

  const coveragePath = isAbsolute(opts.coverage) ? opts.coverage : resolve(rootDir, opts.coverage);
  if (!existsSync(coveragePath)) {
    console.error(
      `ERROR: Coverage file not found: ${toPosix(coveragePath)}. Run test:coverage (with json reporter) first.`,
    );
    process.exit(1);
  }

  const rawCoverage = JSON.parse(readFileSync(coveragePath, 'utf8'));
  const coverageByKey = new Map();
  for (const [covFile, entry] of Object.entries(rawCoverage)) {
    coverageByKey.set(normalizeAbsKey(covFile, rootDir), entry);
  }

  let checkedFiles = 0;
  let coveredFiles = 0;
  let totalFunctions = 0;
  let maxCrap = 0;
  const violations = [];

  for (const rel of targetRelFiles) {
    const absPath = resolve(rootDir, rel);
    if (!existsSync(absPath)) {
      console.warn(`WARN: File not found, skipping: ${rel}`);
      continue;
    }
    if (!isProductionSource(rel)) {
      continue;
    }
    checkedFiles += 1;

    const covEntry = coverageByKey.get(normalizeAbsKey(absPath, rootDir));
    if (covEntry) {
      coveredFiles += 1;
    }

    const fns = extractFunctionsFromFile(ts, absPath);
    for (const fn of fns) {
      totalFunctions += 1;
      const cov = computeFunctionCoverage(covEntry, fn);
      const crap = computeCrapScore(fn.complexity, cov);
      if (crap > maxCrap) maxCrap = crap;

      if (crap > opts.threshold) {
        violations.push({
          file: toPosix(rel),
          line: fn.startLine,
          name: fn.name,
          complexity: fn.complexity,
          coverage: `${(cov * 100).toFixed(1)}%`,
          crap: crap.toFixed(1),
        });
      }
    }
  }

  if (opts.files.length > 0 && coveredFiles === 0) {
    console.error(
      'ERROR: None of the specified --files appear in coverage-final.json. Verify coverage include globs and re-run test:coverage.',
    );
    process.exit(1);
  }

  if (violations.length > 0) {
    console.error(
      `\nCRAP threshold exceeded (threshold: ${opts.threshold}, violations: ${violations.length}):`,
    );
    console.error('FILE:LINE | FUNCTION | COMPLEXITY | COVERAGE | CRAP');
    for (const v of violations.sort((a, b) => Number(b.crap) - Number(a.crap))) {
      console.error(
        `${v.file}:${v.line} | ${v.name} | ${v.complexity} | ${v.coverage} | ${v.crap}`,
      );
    }
  }

  console.log(
    `Summary: files=${checkedFiles}, covered_files=${coveredFiles}, functions=${totalFunctions}, max_crap=${maxCrap.toFixed(1)}, threshold=${opts.threshold}`,
  );

  if (violations.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
});
