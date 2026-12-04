/**
 * Member space platform mini program (member client v1).
 *
 * This ticket delivers the opportunity tab page pages/resource/index. The app entry only
 * boots the configuration: the configuration record is read from the environment, and a
 * missing required variable aborts the start-up with ConfigError instead of falling back to
 * a default value.
 */
import { loadConfig, ConfigError, type AppConfig } from './config/config';
import { runtimeEnv } from './config/env.generated';

let appConfig: AppConfig | null = null;

App({
  globalData: {
    /** The validated configuration of this run. */
    config: null as AppConfig | null,
  },

  onLaunch() {
    try {
      const config = loadConfig(runtimeEnv);
      appConfig = config;
      this.globalData.config = config;
    } catch (error) {
      if (error instanceof ConfigError) {
        // A missing environment variable is a start-up failure, not a warning.
        console.error('[config] ' + error.message);
        throw error;
      }
      throw error;
    }
  },
});

/** The configuration of this run; throws ConfigError when the environment is incomplete. */
export function getAppConfig(): AppConfig {
  if (appConfig === null) {
    appConfig = loadConfig(runtimeEnv);
  }
  return appConfig;
}
