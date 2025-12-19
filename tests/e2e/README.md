# E2E Tests

End-to-end tests using **Vitest Browser Mode** with Playwright to validate SDK behavior in real browsers.

## Purpose

These tests focus on areas that jsdom cannot properly simulate:

1. **Storage - Cookie Backend** (`storage-cookies.spec.ts`)
   - Real cookie attributes (domain, path, secure, sameSite)
   - Cookie persistence across page reloads
   - Cookie expiration behavior
   - Cookie size limits

2. **Context - Browser Detection** (`context-detection.spec.ts`)
   - Accurate user agent parsing across browsers
   - Real device/browser capabilities
   - Screen dimensions
   - Query parameter and hash handling

3. **Poll - External Script Loading** (`poll-external-scripts.spec.ts`)
   - Waiting for CDN scripts (OneTrust, Cookiebot)
   - Waiting for global variables
   - Waiting for DOM elements
   - Timeout handling

## Running Tests

```bash
# Run all E2E tests (headless Chromium)
pnpm test:e2e

# Run with UI mode (interactive, visible browser)
pnpm test:e2e:ui

# Run specific test file
pnpm vitest run tests/e2e/storage-cookies.spec.ts --browser.enabled

# Watch mode
pnpm vitest tests/e2e/ --browser.enabled
```

## Architecture

### Vitest Browser Mode

We use **Vitest Browser Mode** with Playwright (similar to JSTag3), which provides:
- Same test syntax as unit tests (Vitest)
- Real browser environment (Playwright)
- Fast test execution
- Integrated with existing test infrastructure

Tests run directly in the browser, not through `page.evaluate()` like standalone Playwright.

### Test Structure

```typescript
import { SDK } from '@lytics/sdk-kit';
import { storagePlugin } from '@lytics/sdk-kit-plugins';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('My E2E Test', () => {
  let sdk: SDK;

  beforeEach(async () => {
    // Create SDK instance - runs in real browser
    sdk = new SDK();
    sdk.use(storagePlugin);
    await sdk.init();
  });

  afterEach(() => {
    sdk?.destroy();
  });

  it('should work in real browser', () => {
    // Direct access to SDK, window, document, etc.
    expect(document.cookie).toBeDefined();
    expect(window.navigator.userAgent).toBeTruthy();
  });
});
```

## Browser Support

Currently tests run against:
- **Chromium** (Chrome, Edge)

Future: Can be extended to Firefox and WebKit if needed.

## CI Integration

E2E tests run on CI with:
- **Only on `main` branch** (after merge)
- Playwright browser caching
- Screenshots on failure
- Artifact upload for debugging

This keeps PR feedback loops fast while still validating production behavior.

## Debugging

```bash
# Run tests with visible browser
pnpm test:e2e:ui

# Run specific test with debug output
DEBUG=vitest* pnpm vitest run tests/e2e/storage-cookies.spec.ts --browser.enabled

# View screenshots from failed tests
open tests/e2e/__screenshots__/
```

## Writing New E2E Tests

Only add E2E tests for functionality that **cannot be tested with jsdom**:

✅ **Good candidates:**
- Real browser APIs (cookies, storage quotas)
- External script loading
- Cross-browser compatibility
- Network behavior
- Real user agent parsing
- Actual DOM rendering behavior

❌ **Bad candidates:**
- Basic plugin functionality (use unit tests)
- Event emission (use unit tests)
- Configuration (use unit tests)
- Plugin interactions (use integration tests)

## Performance

E2E tests are slower than unit/integration tests:
- Unit tests: ~10ms per test
- Integration tests: ~50ms per test
- E2E tests: ~50-200ms per test (Vitest browser mode)

Vitest browser mode is significantly faster than standalone Playwright (2-5s per test).

## Coverage

E2E tests complement but do not replace unit/integration tests:
- **Unit tests**: 98.97% coverage (core), 95%+ (plugins)
- **Integration tests**: Plugin interactions
- **E2E tests**: Real browser behavior (targeted)

All three layers are necessary for confidence in production deployments.

## Troubleshooting

### Tests timeout
- Check that plugins are properly initialized
- Increase timeout in test: `{ timeout: 10000 }`
- Check browser console in UI mode

### Plugin methods undefined
- Ensure plugin is registered: `sdk.use(myPlugin)`
- Ensure SDK is initialized: `await sdk.init()`
- Check plugin exposes the method via `plugin.expose()`

### Browser not starting
- Install browsers: `pnpm exec playwright install chromium`
- Check system dependencies: `pnpm exec playwright install-deps`

