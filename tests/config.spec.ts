import { describe, expect, it } from 'vitest';
import { ConfigError, REQUIRED_ENV_KEYS, loadConfig } from '../miniprogram/config/config';
import { runtimeEnv } from '../miniprogram/config/env.generated';

describe('configuration comes from the environment only', () => {
  it('raises ConfigError when a required variable is missing', () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
    expect(() => loadConfig({})).toThrow(/RESOURCE_API_BASE_URL/);
  });

  it('raises ConfigError when a required variable is blank', () => {
    expect(() => loadConfig({ RESOURCE_API_BASE_URL: '   ', RESOURCE_API_ENV: 'test' })).toThrow(ConfigError);
  });

  it('names every missing key', () => {
    try {
      loadConfig({});
      throw new Error('expected ConfigError');
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).missingKeys).toEqual([...REQUIRED_ENV_KEYS]);
    }
  });

  it('applies no default value', () => {
    expect(() => loadConfig({ RESOURCE_API_BASE_URL: 'https://example.invalid/api' })).toThrow(ConfigError);
  });

  it('returns the trimmed values when the environment is complete', () => {
    const config = loadConfig({
      RESOURCE_API_BASE_URL: 'https://example.invalid/api',
      RESOURCE_API_ENV: 'staging',
    });
    expect(config.apiBaseUrl).toBe('https://example.invalid/api');
    expect(config.apiEnv).toBe('staging');
  });

  it('the committed environment record carries no value', () => {
    for (const key of REQUIRED_ENV_KEYS) {
      expect(runtimeEnv[key]).toBeUndefined();
    }
    expect(() => loadConfig(runtimeEnv)).toThrow(ConfigError);
  });
});
