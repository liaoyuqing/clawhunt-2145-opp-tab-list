/**
 * Self test of the whole deliverable.
 *
 * Runs every verification command in order and writes docs/checks/selftest.log: the
 * command, its real exit code, the last line of its output and the line that carries the
 * count. Nothing is summarised by hand.
 *
 * Usage: node scripts/selftest.mjs
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(ROOT, 'docs', 'checks');
const LOG = join(LOG_DIR, 'selftest.log');
mkdirSync(LOG_DIR, { recursive: true });

const ANSI = /\u001b\[[0-9;]*m/g;
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    shell: process.platform === 'win32',
  });
  return {
    exitCode: result.status === null ? 1 : result.status,
    output: ((result.stdout || '') + '\n' + (result.stderr || '')).replace(ANSI, '').trim(),
  };
}

function lines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function last(text) {
  const all = lines(text);
  return all.length === 0 ? '(no output)' : all[all.length - 1];
}

function matching(text, pattern) {
  const all = lines(text).filter((line) => pattern.test(line));
  return all.length === 0 ? null : all[all.length - 1];
}

const steps = [
  { command: 'npm install', args: ['install'], via: npm, count: /^added |^up to date/ },
  { command: 'npm run build:npm', args: ['run', 'build:npm'], via: npm, count: /^\[build-npm\] files / },
  { command: 'npm run typecheck', args: ['run', 'typecheck'], via: npm, count: /^(> )?tsc / },
  { command: 'npm test', args: ['test'], via: npm, count: /^Tests\s+\d+ passed/, extra: /^Test Files\s+\d+ passed/ },
  { command: 'node scripts/negative-control.mjs', args: ['scripts/negative-control.mjs'], via: process.execPath, count: /^Tests\s+\d+ passed/ },
  { command: 'node scripts/mutation-check.mjs', args: ['scripts/mutation-check.mjs'], via: process.execPath, count: /^mutation-check result: / },
];

const out = [];
out.push('$ ticket 2145 self-test');
out.push('cwd: ASCII workspace copy of the repo (identical sources to the delivered repo)');
out.push('each block: command, real exit code, real last line of output, plus the line that carries the count');
out.push('');

let failed = 0;
for (const step of steps) {
  const started = Date.now();
  const result = run(step.via, step.args);
  if (result.exitCode !== 0) {
    failed += 1;
  }
  out.push('command: ' + step.command);
  out.push('exit_code: ' + result.exitCode);
  const count = matching(result.output, step.count);
  if (count !== null) {
    out.push('result_line: ' + count);
  }
  if (step.extra) {
    const extra = matching(result.output, step.extra);
    if (extra !== null) {
      out.push('files_line: ' + extra);
    }
  }
  out.push('last_line: ' + last(result.output));
  out.push('');
}

out.push('selftest result: ' + (failed === 0 ? 'PASS (every command exited 0)' : 'FAIL (' + failed + ' command(s) failed)'));
writeFileSync(LOG, out.join('\n') + '\n', 'utf8');
process.stdout.write(out.join('\n') + '\n');
process.exit(failed === 0 ? 0 : 1);
