/**
 * Mutation based reverse control (reverse comparison).
 *
 * The positive unit tests are only meaningful if they can actually turn red. For every
 * mutation below the script performs the full cycle and records all four steps:
 *
 *   1. break    - rewrite one anchor of the shipped implementation
 *   2. red      - run the positive suite, record the exit code and the exact failing
 *                 assertion text (this must be non-zero)
 *   3. restore  - write the original bytes back and verify the file is byte identical
 *   4. green    - run the positive suite again and record the exit code (this must be 0)
 *
 * If a mutation stays green, or a restore does not reproduce the original bytes, the
 * script fails.
 *
 * Usage: node scripts/mutation-check.mjs
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(ROOT, 'docs', 'checks');
const LOG = join(LOG_DIR, 'mutation-check.log');
mkdirSync(LOG_DIR, { recursive: true });

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const ANSI = /\u001b\[[0-9;]*m/g;

/**
 * Run the positive test suite.
 *
 * @returns {{exitCode: number, output: string}}
 */
function runSuite() {
  const result = spawnSync(npm, ['exec', '--', 'vitest', 'run'], {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  return {
    exitCode: result.status === null ? 1 : result.status,
    output: ((result.stdout || '') + '\n' + (result.stderr || '')).replace(ANSI, ''),
  };
}

/**
 * Pull the failing test titles and their assertion messages out of the suite output.
 *
 * @param {string} output raw suite output
 * @returns {string[]} one line per failure
 */
function failures(output) {
  const lines = output.split('\n');
  const picked = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('FAIL ')) {
      picked.push(trimmed);
    } else if (/^AssertionError/.test(trimmed)) {
      picked.push('  ' + trimmed);
    }
  }
  return picked;
}

/**
 * Pull the summary lines of a suite run.
 *
 * @param {string} output raw suite output
 * @returns {string[]}
 */
function summary(output) {
  return output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^Test Files |^Tests /.test(line));
}

const mutations = [
  {
    name: 'AC3 the search history cap becomes 20 entries',
    file: 'miniprogram/utils/resource-query.ts',
    from: 'export const SEARCH_HISTORY_LIMIT = 10;',
    to: 'export const SEARCH_HISTORY_LIMIT = 20;',
  },
  {
    name: 'AC2 the match score option is offered to a guest',
    file: 'miniprogram/utils/resource-query.ts',
    from: '  return SORT_OPTIONS.filter((option) => option.value !== MATCH_SORT);',
    to: '  return SORT_OPTIONS.slice();',
  },
  {
    name: 'AC4 the certification gate in front of publishing is removed',
    file: 'miniprogram/controller/resource-controller.ts',
    from: "    if (!this.state.certified) {\n      this.host.toast('完成企业认证后即可发布资源');\n      return;\n    }",
    to: '    if (false) {\n      return;\n    }',
  },
  {
    name: 'the minimum keyword length becomes one character',
    file: 'miniprogram/utils/resource-query.ts',
    from: 'return normalizeKeyword(raw).length >= SEARCH_MIN_LENGTH;',
    to: 'return normalizeKeyword(raw).length >= 1;',
  },
  {
    name: 'the relative publish time becomes an absolute date',
    file: 'miniprogram/utils/resource-query.ts',
    from: "    return Math.floor(diff / DAY_MS) + ' 天前';",
    to: "    const date = new Date(then);\n    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());",
  },
  {
    name: 'the page always renders the match score',
    file: 'miniprogram/pages/resource/index.wxml',
    from: 'show-score="{{certified}}"',
    to: 'show-score="{{true}}"',
  },
];

const lines = [];
lines.push('$ node scripts/mutation-check.mjs');
lines.push('reverse control: every mutation must run the four step cycle break -> red -> restore -> green');
lines.push('');

let failed = 0;
for (const mutation of mutations) {
  const target = join(ROOT, mutation.file);
  const original = readFileSync(target, 'utf8');
  if (original.indexOf(mutation.from) < 0) {
    throw new Error('mutation anchor not found in ' + mutation.file + ': ' + mutation.from);
  }

  // 1. break
  writeFileSync(target, original.replace(mutation.from, mutation.to), 'utf8');

  // 2. red
  const redRun = runSuite();

  // 3. restore
  writeFileSync(target, original, 'utf8');
  const restored = readFileSync(target, 'utf8') === original;

  // 4. green
  const greenRun = runSuite();

  const red = redRun.exitCode !== 0;
  const green = greenRun.exitCode === 0;
  if (!red || !green || !restored) {
    failed += 1;
  }

  lines.push('=== mutation: ' + mutation.name + ' ===');
  lines.push('file: ' + mutation.file);
  lines.push('break: "' + mutation.from.split('\n')[0] + '" -> "' + mutation.to.split('\n')[0] + '"');
  lines.push('red: exit_code=' + redRun.exitCode + ' (expected non-zero)  ' + (red ? 'OK' : 'THE SUITE DID NOT TURN RED'));
  for (const line of summary(redRun.output)) {
    lines.push('  ' + line);
  }
  for (const line of failures(redRun.output).slice(0, 8)) {
    lines.push('  ' + line);
  }
  lines.push('restore: byte identical=' + (restored ? 'true' : 'false') + (restored ? '  OK' : '  RESTORE MISMATCH'));
  lines.push('green: exit_code=' + greenRun.exitCode + ' (expected zero)  ' + (green ? 'OK' : 'THE SUITE DID NOT TURN GREEN'));
  for (const line of summary(greenRun.output)) {
    lines.push('  ' + line);
  }
  lines.push('');
}

lines.push(
  'mutation-check result: ' +
    (failed === 0
      ? 'PASS (' + mutations.length + ' mutations, every one turned the suite red and returned to green)'
      : 'FAIL (' + failed + ' mutation(s) did not complete the cycle)'),
);
const report = lines.join('\n');
writeFileSync(LOG, report + '\n', 'utf8');
console.log(report);
console.log('[mutation-check] log written to ' + LOG);
process.exit(failed === 0 ? 0 : 1);
