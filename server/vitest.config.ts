import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Runs before each test file, so it can point everything at the test database first
    setupFiles: ['tests/setup.ts'],
    // The database tests share one database, so run files one at a time
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
