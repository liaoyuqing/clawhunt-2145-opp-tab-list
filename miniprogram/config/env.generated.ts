/**
 * Runtime environment record of the mini program.
 *
 * The mini program has no process.env at runtime. This record is generated at build time
 * by scripts/gen-env.mjs, which reads the machine environment variables and refuses to
 * write anything when a required variable is absent. The committed content below is the
 * un-configured record: it carries no value for any key, so config/config.ts raises
 * ConfigError at start-up until the record is regenerated from real environment variables.
 *
 * Run `npm run gen:env` after exporting RESOURCE_API_BASE_URL and RESOURCE_API_ENV.
 */
export const runtimeEnv: Record<string, string | undefined> = {};
