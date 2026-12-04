/**
 * Configuration is read from environment variables only.
 *
 * There is no default value for any key: a missing or blank required variable makes
 * loadConfig() raise ConfigError, which aborts the app start-up. The environment record
 * itself is produced at build time by scripts/gen-env.mjs from the machine environment
 * (see miniprogram/config/env.generated.ts); this module only validates and exposes it.
 */

export class ConfigError extends Error {
  readonly missingKeys: string[];

  constructor(missingKeys: string[]) {
    super('ConfigError: missing required environment variables: ' + missingKeys.join(', '));
    this.name = 'ConfigError';
    this.missingKeys = missingKeys;
  }
}

/** Required environment variables, in declaration order. */
export const REQUIRED_ENV_KEYS = ['RESOURCE_API_BASE_URL', 'RESOURCE_API_ENV'] as const;

export interface AppConfig {
  /** Base URL of the resource list endpoint. */
  apiBaseUrl: string;
  /** Deployment environment label. */
  apiEnv: string;
}

function isBlank(value: string | undefined): boolean {
  return value === undefined || String(value).trim() === '';
}

/**
 * Validate an environment record and return the typed application config.
 *
 * @throws ConfigError when any required key is missing or blank. No default is applied.
 */
export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const missing = (REQUIRED_ENV_KEYS as readonly string[]).filter((key) => isBlank(env[key]));
  if (missing.length > 0) {
    throw new ConfigError(missing);
  }
  return {
    apiBaseUrl: (env.RESOURCE_API_BASE_URL as string).trim(),
    apiEnv: (env.RESOURCE_API_ENV as string).trim(),
  };
}
