import { defineConfig } from 'vitest/config';

// main.ts must stay a thin wrapper over `start()` (which is covered); only the
// two-line process bootstrap is excluded from coverage.
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/main.ts'],
      reporter: ['text', 'json-summary'],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
