import { resolve } from 'path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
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
      '@lytics/sdk-kit': resolve(__dirname, 'packages/core/src'),
      '@lytics/sdk-kit-plugins': resolve(__dirname, 'packages/plugins/src'),
      '@lytics/sdk-kit-testing': resolve(__dirname, 'packages/testing/src'),
    },
  },
});
