import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  optimizeDeps: {
    exclude: ['playwright', 'playwright-core', '@playwright/test', 'fsevents'],
  },
  test: {
    globals: true,
    // Use jsdom for unit/integration tests
    environment: 'jsdom',
    include: ['packages/**/*.{test,spec}.ts', 'tests/integration/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        '**/node_modules/**',
        '**/dist/**',
        '**/*.d.ts',
        '**/test/**',
        '**/index.ts', // Barrel export files
        '**/use.ts', // Legacy file
      ],
    },
  },
  resolve: {
    alias: {
      '@prosdevlab/sdk-kit': resolve(__dirname, 'packages/core/src'),
      '@prosdevlab/sdk-kit-plugins': resolve(__dirname, 'packages/plugins/src'),
      '@prosdevlab/sdk-kit-testing': resolve(__dirname, 'packages/testing/src'),
    },
  },
});
