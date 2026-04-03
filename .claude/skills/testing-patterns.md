---
name: testing-patterns
description: Testing strategies, tools, and coverage requirements for SDK Kit
version: 1.0.0
phase: null
spec_files:
  - vitest.config.ts
  - playwright.config.ts
concepts:
  - unit-testing
  - integration-testing
  - e2e-testing
  - coverage-requirements
  - browser-api-mocking
detection:
  patterns: ["\\.test\\.ts$", "\\.spec\\.ts$"]
  files: ["vitest.config.ts", "playwright.config.ts"]
---

# Testing Patterns

## Core Concepts

SDK Kit uses a **layered testing strategy**:

1. **Unit Tests** - Vitest with jsdom (fast, isolated)
2. **Integration Tests** - Vitest with multiple components
3. **E2E Tests** - Playwright in real browsers (Phase 2+)

### Coverage Requirements

- **Phase 1-2**: >80% coverage
- **Phase 3+**: >90% coverage (higher bar for plugin extensibility)

Coverage includes:
- Line coverage
- Branch coverage
- Function coverage

**Critical**: Never reduce coverage to make tests pass. Fix the test or the code.

### Test Organization

Tests are **colocated** with source files:

```
packages/core/src/
├── sdk.ts
├── sdk.test.ts          # Unit tests for SDK class
├── emitter.ts
├── emitter.test.ts      # Unit tests for Emitter
└── integration/
    └── plugin-system.test.ts  # Integration test
```

## Testing Tools

### Vitest (Unit + Integration)

**Configuration** (`vitest.config.ts`):
```typescript
export default defineConfig({
  test: {
    environment: 'jsdom',        // Browser-like environment
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      lines: 80,                 // Minimum 80% (90% for Phase 3+)
      functions: 80,
      branches: 80,
      statements: 80
    }
  }
});
```

**Key features**:
- Fast parallel execution
- Watch mode for development
- Built-in mocking
- Coverage built-in

### Playwright (E2E)

**Configuration** (`playwright.config.ts`):
```typescript
export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://localhost:3000',
  },
  webServer: {
    command: 'pnpm preview',
    port: 3000,
  },
});
```

**When to use**:
- Testing browser APIs that can't be mocked (localStorage, cookies)
- Multi-tab/window scenarios
- Real network requests
- Visual regression

## Code Patterns

### Unit Test Structure

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SDK } from './sdk';

describe('SDK', () => {
  let sdk: SDK;

  beforeEach(() => {
    // Fresh instance for each test
    sdk = new SDK({ aid: 'test' });
  });

  it('should initialize with config', () => {
    expect(sdk.config.get('aid')).toBe('test');
  });

  it('should load plugins', () => {
    const plugin = vi.fn();
    sdk.use(plugin);
    expect(plugin).toHaveBeenCalledWith(
      expect.any(Object), // plugin capabilities
      sdk,                // instance
      expect.any(Object)  // config
    );
  });
});
```

**Pattern**: Arrange → Act → Assert

### Integration Test Structure

```typescript
import { describe, it, expect } from 'vitest';
import { SDK } from '../sdk';
import { storagePlugin } from '@prosdevlab/sdk-kit-plugins';

describe('SDK with Storage Plugin', () => {
  it('should persist data across instances', () => {
    // Arrange: Setup first instance
    const sdk1 = new SDK({ aid: 'test' });
    sdk1.use(storagePlugin);

    // Act: Store data
    sdk1.storage.set('key', 'value');

    // Assert: New instance loads data
    const sdk2 = new SDK({ aid: 'test' });
    sdk2.use(storagePlugin);
    expect(sdk2.storage.get('key')).toBe('value');
  });
});
```

**Pattern**: Test realistic workflows spanning multiple components

### Mocking Browser APIs

```typescript
import { beforeEach, vi } from 'vitest';

describe('Storage Plugin', () => {
  beforeEach(() => {
    // Mock localStorage
    const storage = new Map<string, string>();
    global.localStorage = {
      getItem: vi.fn((key) => storage.get(key) ?? null),
      setItem: vi.fn((key, value) => storage.set(key, value)),
      removeItem: vi.fn((key) => storage.delete(key)),
      clear: vi.fn(() => storage.clear()),
      key: vi.fn((index) => Array.from(storage.keys())[index] ?? null),
      length: storage.size,
    };
  });

  it('should use localStorage', () => {
    // Test uses mocked localStorage
  });
});
```

**Common mocks**:
- `localStorage` / `sessionStorage`
- `document.cookie`
- `navigator.userAgent`
- `window.location`

### Testing Plugin Functions

```typescript
import { describe, it, expect, vi } from 'vitest';
import type { Plugin, SDK } from '@prosdevlab/sdk-kit';

function testPlugin(plugin: Plugin, instance: SDK): void {
  plugin.ns('test');
  plugin.expose({ method: () => 'value' });
}

describe('testPlugin', () => {
  it('should expose method', () => {
    const mockPlugin = {
      ns: vi.fn(),
      expose: vi.fn(),
      defaults: vi.fn(),
      emit: vi.fn(),
    };
    const mockInstance = {} as SDK;

    testPlugin(mockPlugin, mockInstance);

    expect(mockPlugin.ns).toHaveBeenCalledWith('test');
    expect(mockPlugin.expose).toHaveBeenCalledWith({
      method: expect.any(Function)
    });
  });
});
```

**Pattern**: Mock plugin capabilities, verify calls

### Async Testing

```typescript
import { describe, it, expect } from 'vitest';

describe('Async operations', () => {
  it('should handle promises', async () => {
    const result = await sdk.ready();
    expect(result).toBe(true);
  });

  it('should handle timeouts', async () => {
    vi.useFakeTimers();

    const promise = sdk.poll.schedule('task', () => {}, 1000);

    vi.advanceTimersByTime(1000);
    await promise;

    expect(sdk.poll.has('task')).toBe(true);

    vi.useRealTimers();
  });
});
```

### Testing Events

```typescript
import { describe, it, expect, vi } from 'vitest';

describe('Event system', () => {
  it('should emit and listen to events', () => {
    const listener = vi.fn();
    sdk.on('custom:event', listener);

    sdk.emit('custom:event', { data: 'value' });

    expect(listener).toHaveBeenCalledWith({ data: 'value' });
  });

  it('should support wildcard listeners', () => {
    const listener = vi.fn();
    sdk.on('namespace:*', listener);

    sdk.emit('namespace:event1', {});
    sdk.emit('namespace:event2', {});

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
```

## Running Tests

```bash
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with coverage
pnpm test:coverage

# Run specific test file
pnpm vitest run src/sdk.test.ts

# Run E2E tests (Phase 2+)
pnpm test:e2e

# Run tests for specific package
pnpm -F "@prosdevlab/sdk-kit" test
```

## Coverage Reports

After running `pnpm test:coverage`:

```
coverage/
├── index.html          # Visual report
├── coverage-final.json # Machine-readable
└── lcov.info          # For CI integrations
```

**CI Integration**: Coverage reports are uploaded to GitHub Actions artifacts.

## Anti-Patterns

- ❌ **Testing implementation details** - Test behavior, not internals
- ❌ **Shallow tests for coverage** - Coverage must be meaningful
- ❌ **Not mocking browser APIs** - Tests must be deterministic
- ❌ **Global state between tests** - Use `beforeEach` to reset
- ❌ **Skipping E2E tests** - Some behaviors can't be tested in jsdom
- ❌ **Not testing error cases** - Test both success and failure paths
- ❌ **Hardcoding timeouts** - Use fake timers for predictable tests
- ❌ **Ignoring TypeScript errors in tests** - Tests must be type-safe
