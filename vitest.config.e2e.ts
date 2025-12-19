import { resolve } from 'node:path';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  optimizeDeps: {
    exclude: ['playwright', 'playwright-core', '@playwright/test', 'fsevents'],
  },
  test: {
    globals: true,
    include: ['tests/e2e/**/*.spec.ts'],
    // Browser mode for E2E tests (uses Playwright)
    browser: {
      enabled: true,
      provider: playwright(),
      name: 'chromium',
      headless: true,
      instances: [{ browser: 'chromium' }],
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
