/**
 * Generate miniprogram/config/env.generated.ts from the machine environment variables.
 *
 * The mini program has no process.env at runtime, so the environment record it boots with
 * is produced here, at build time, from the environment variables of the machine that runs
 * the generator. The generated module is a build artifact and is not committed.
 *
 * No default value is ever applied: when a required variable is absent the generator
 * refuses to write anything and exits non-zero, so the app would start with an empty
 * environment record and config/config.ts raises ConfigError.
 *
 * Required environment variables:
 *   RESOURCE_API_BASE_URL  base URL of the resource list endpoint (mock transport in this repo)
 *   RESOURCE_API_ENV       deployment environment label
 *
 * Usage: npm run gen:env
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'miniprogram', 'config', 'env.generated.ts');
const REQUIRED = ['RESOURCE_API_BASE_URL', 'RESOURCE_API_ENV'];

const env = process.env;
const missing = REQUIRED.filter((key) => {
  const value = env[key];
  return value === undefined || String(value).trim() === '';
});

if (missing.length > 0) {
  console.error('[gen-env] ConfigError: missing required environment variables: ' + missing.join(', '));
  console.error('[gen-env] no default value is applied; export them and re-run npm run gen:env');
  process.exit(1);
}

const lines = REQUIRED.map(
  (key) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(String(env[key])) + ',',
);
const body = [
  '// GENERATED FILE - regenerate with npm run gen:env. Do not edit by hand.',
  '// Source: the environment variables of the machine that ran the generator.',
  '// No default is applied here; the app raises ConfigError when a required key is absent.',
  'export const runtimeEnv: Record<string, string | undefined> = {',
  ...lines,
  '};',
  '',
].join('\n');

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, body, 'utf8');
console.log('[gen-env] wrote ' + OUT);
console.log('[gen-env] keys: ' + REQUIRED.join(', '));
