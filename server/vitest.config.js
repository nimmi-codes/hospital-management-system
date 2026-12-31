import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: './tests/globalSetup.js',
    // Each file uses its own database, and Atlas's free tier allows 500 collections.
    maxWorkers: 7,
    testTimeout: 60_000,
    hookTimeout: 90_000,
  },
});
