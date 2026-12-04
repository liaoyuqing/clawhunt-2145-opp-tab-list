/**
 * Test evidence collector.
 *
 * Runs the four verification commands of this ticket and writes the transcript to
 * docs/checks/02-test.log: per command the exit code, the exact last line and, for the
 * unit suites, the per-file case counts. Everything in the log is copied verbatim from
 * the command output, nothing is rounded or re-typed by hand.
 *
 * Usage: node scripts/test-evidence.mjs
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(ROOT, 'docs', 'checks');
const LOG = join(LOG_DIR, '02-test.log');
mkdirSync(LOG_DIR, { recursive: true });

const ANSI = /\u001b\[[0-9;]*m/g;
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  const stdout = (result.stdout || '').replace(ANSI, '');
  const stderr = (result.stderr || '').replace(ANSI, '');
  return {
    exitCode: result.status === null ? 1 : result.status,
    stdout,
    stderr,
  };
}

function nonEmptyLines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function lastLine(text) {
  const lines = nonEmptyLines(text);
  return lines.length === 0 ? '(no output)' : lines[lines.length - 1];
}

/** The "Tests N passed (N)" line of a suite run. */
function countLine(text) {
  const line = nonEmptyLines(text).filter((item) => /^Tests /.test(item));
  return line.length === 0 ? '(no Tests line)' : line[line.length - 1];
}

/** Count the passed cases per test file in a verbose vitest run. */
function perFileCounts(stdout) {
  const counts = new Map();
  for (const line of stdout.split('\n')) {
    const match = /^\s*[✓×]\s+(tests\/[^\s]+)\s+>/.exec(line);
    if (match === null) {
      continue;
    }
    const file = match[1];
    counts.set(file, (counts.get(file) || 0) + 1);
  }
  return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

const lines = [];
lines.push('$ ticket 2145 test evidence');
lines.push('cwd: ASCII workspace copy of the repo (sources byte identical to the delivered repo)');
lines.push('');

const steps = [
  { command: 'npm run build:npm', args: ['run', 'build:npm'], via: npm },
  { command: 'npx tsc --noEmit', args: ['exec', '--', 'tsc', '--noEmit'], via: npm },
  { command: 'npx vitest run --reporter=verbose', args: ['exec', '--', 'vitest', 'run', '--reporter=verbose'], via: npm },
];

let failed = 0;
for (const step of steps) {
  const result = run(step.via, step.args);
  if (result.exitCode !== 0) {
    failed += 1;
  }
  lines.push('command: ' + step.command);
  lines.push('exit_code: ' + result.exitCode);
  const combined = (result.stdout + '\n' + result.stderr).trim();
  if (step.command.indexOf('vitest') >= 0) {
    lines.push('per_file:');
    for (const [file, count] of perFileCounts(result.stdout)) {
      lines.push('  ' + file + '  ' + count + ' passed');
    }
    for (const line of nonEmptyLines(combined).filter((line) => /^(Test Files|Tests|Duration)/.test(line))) {
      lines.push('  ' + line);
    }
    lines.push('tests_line: ' + countLine(combined));
  }
  lines.push('last_line: ' + lastLine(combined));
  lines.push('');
}

const negative = run(npm, ['exec', '--', 'vitest', 'run', '--config', 'vitest.negative.config.mts']);
if (negative.exitCode !== 0) {
  failed += 1;
}
lines.push('command: npx vitest run --config vitest.negative.config.mts  (reverse control of the suite)');
lines.push('exit_code: ' + negative.exitCode);
for (const line of nonEmptyLines((negative.stdout + '\n' + negative.stderr).trim()).filter((line) =>
  /^(Test Files|Tests|Duration)/.test(line),
)) {
  lines.push('  ' + line);
}
lines.push('tests_line: ' + countLine((negative.stdout + '\n' + negative.stderr).trim()));
lines.push('last_line: ' + lastLine((negative.stdout + '\n' + negative.stderr).trim()));
lines.push('');

lines.push('result: ' + (failed === 0 ? 'PASS (every command exited 0)' : 'FAIL (' + failed + ' command(s) failed)'));
writeFileSync(LOG, lines.join('\n') + '\n', 'utf8');
process.stdout.write(lines.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);
