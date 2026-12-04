/**
 * Run the negative control (reverse comparison) suite and write its raw output to
 * docs/checks/negative-control.log.
 *
 * The suite deliberately breaks the implementation and asserts that the consistency
 * checks turn red. Without this suite the checks could only prove "nothing crashed".
 *
 * Usage: node scripts/negative-control.mjs
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(ROOT, 'docs', 'checks');
const LOG = join(LOG_DIR, 'negative-control.log');

mkdirSync(LOG_DIR, { recursive: true });

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const result = spawnSync(npm, ['exec', '--', 'vitest', 'run', '--config', 'vitest.negative.config.mts'], {
  cwd: ROOT,
  encoding: 'utf8',
  shell: process.platform === 'win32',
});

const output = [
  '$ npx vitest run --config vitest.negative.config.mts',
  'exit_code=' + (result.status === null ? 'null' : String(result.status)),
  '',
  (result.stdout || '').trim(),
  '',
  (result.stderr || '').trim(),
].join('\n');

writeFileSync(LOG, output + '\n', 'utf8');
console.log(output);
console.log('[negative-control] log written to ' + LOG);
process.exit(result.status === null ? 1 : result.status);
