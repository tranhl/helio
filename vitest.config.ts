import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Every core. The slow tests are cut into files of about half a minute, since a file's tests run
    // one after the other and files side by side (see src/today/testing/across.ts).
    maxWorkers: '100%',
    // The detection tests synthesize and analyse thousands of strums.
    testTimeout: 120_000,
  },
});
