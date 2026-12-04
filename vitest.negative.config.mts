import { defineConfig } from 'vitest/config';

/**
 * Separate vitest project for the negative control (reverse comparison) suite.
 *
 * The negative control deliberately breaks the implementation and proves that the
 * consistency checks turn red. It is kept out of the default test run so that
 * "npm test" stays green, and it is executed by scripts/negative-control.mjs.
 */
export default defineConfig({
  test: {
    include: ['tests/negative/**/*.spec.ts'],
    environment: 'node',
  },
});
