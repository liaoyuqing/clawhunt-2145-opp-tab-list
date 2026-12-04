import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.spec.ts'],
    // The negative control suite is a separate project; see vitest.negative.config.mts.
    exclude: ['tests/negative/**', 'node_modules/**'],
    environment: 'node',
  },
});
