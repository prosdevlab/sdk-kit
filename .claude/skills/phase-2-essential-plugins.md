---
name: phase-2-essential-plugins
description: Essential plugin patterns for storage, consent, context, polling, queuing, and transport
version: 1.0.0
phase: 2
spec_files:
  - specs/phase-2-essential-plugins/spec.md
  - specs/phase-2-essential-plugins/plan.md
  - specs/phase-2-essential-plugins/tasks.md
concepts:
  - backend-abstraction
  - browser-api-integration
  - e2e-testing
  - plugin-composition
  - graceful-degradation
detection:
  patterns: ["packages/plugins/"]
  files: ["packages/plugins/src/**/*.ts"]
---

# Phase 2: Essential Plugins

## Core Concepts

Phase 2 delivers **6 essential plugins** that provide common SDK functionality. These are **Tier 1 plugins** (generic, maintained in monorepo) as opposed to Tier 2 plugins (domain-specific, separate packages).

### Six Essential Plugins

1. **Storage** - Browser storage abstraction (cookies, localStorage, sessionStorage)
2. **Consent** - GDPR/CCPA compliance helpers
3. **Context** - Page context capture (URL, referrer, device info)
4. **Poll** - Wait for external scripts/conditions
5. **Queue** - Event batching and queuing
6. **Transport** - HTTP transport (fetch, beacon, pixel)

**Design Principles**:
- **Generic & Reusable** - Not domain-specific
- **Browser-First** - Designed for browser environments
- **Well-Tested** - >90% coverage (higher than Phase 1's 80%)
- **Zero Dependencies** - Only depend on `@prosdevlab/sdk-kit`

### Standard Plugin Structure

All plugins follow a consistent pattern:

```typescript
export const myPlugin: PluginFunction = (plugin, instance, config) => {
  // 1. Namespace
  plugin.ns('my.plugin');

  // 2. Defaults
  plugin.defaults({
    my: {
      setting: 'value'
    }
  });

  // 3. Expose API
  plugin.expose({
    myMethod() {
      // Implementation
    }
  });

  // 4. Lifecycle hooks
  instance.on('sdk:ready', () => {
    plugin.emit('my:ready');
  });
};
```

## Plugin Patterns

### 1. Storage Plugin - Backend Abstraction

**Purpose**: Universal storage interface across multiple backends.

```typescript
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');

  plugin.defaults({
    storage: {
      backend: 'localStorage', // or 'sessionStorage', 'cookie', 'memory'
      prefix: 'sdk_',
      ttl: null // Time-to-live in seconds
    }
  });

  // Backend implementations
  const backends = {
    localStorage: {
      get: (key) => localStorage.getItem(key),
      set: (key, value) => localStorage.setItem(key, value),
      remove: (key) => localStorage.removeItem(key),
      clear: () => localStorage.clear()
    },
    sessionStorage: { /* similar */ },
    cookie: { /* cookie implementation */ },
    memory: new Map() // Fallback when storage unavailable
  };

  plugin.expose({
    storage: {
      set(key: string, value: any, options?: StorageOptions) {
        const backend = options?.backend || config.get('storage.backend');
        const prefix = config.get('storage.prefix');
        const prefixedKey = `${prefix}${key}`;

        backends[backend].set(prefixedKey, JSON.stringify(value));

        plugin.emit('storage:set', { key, value, backend });
      },

      get(key: string, options?: StorageOptions): any {
        const backend = options?.backend || config.get('storage.backend');
        const prefix = config.get('storage.prefix');
        const prefixedKey = `${prefix}${key}`;

        const value = backends[backend].get(prefixedKey);
        return value ? JSON.parse(value) : null;
      }
    }
  });
};
```

**Key patterns**:
- Backend abstraction interface
- Automatic JSON serialization
- Memory fallback for unavailable storage
- Namespace prefix to avoid collisions
- Options override default backend

### 2. Consent Plugin - Middleware Pattern

**Purpose**: GDPR/CCPA consent management.

```typescript
export const consentPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('consent');

  let consentStatus = {
    analytics: false,
    marketing: false,
    functional: true // Functional always granted
  };

  plugin.defaults({
    consent: {
      required: ['analytics', 'marketing'],
      wait: true // Wait for consent before init
    }
  });

  plugin.expose({
    isGranted(category: string): boolean {
      return consentStatus[category] || false;
    },

    grantConsent(categories: string[]) {
      for (const category of categories) {
        consentStatus[category] = true;
      }
      plugin.emit('consent:granted', categories);
    },

    waitForConsent(category: string): Promise<void> {
      if (consentStatus[category]) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        const handler = (categories: string[]) => {
          if (categories.includes(category)) {
            instance.off('consent:granted', handler);
            resolve();
          }
        };
        instance.on('consent:granted', handler);
      });
    }
  });
};
```

**Key patterns**:
- Status tracking (granted/denied/pending)
- Category-based consent
- Promise-based wait API
- Event emission on consent change

### 3. Context Plugin - Auto-Capture

**Purpose**: Capture page and environment context.

```typescript
export const contextPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('context');

  plugin.defaults({
    context: {
      autoCapture: true,
      captureUserAgent: true,
      captureScreen: true
    }
  });

  function captureContext() {
    return {
      url: window.location.href,
      path: window.location.pathname,
      query: Object.fromEntries(new URLSearchParams(window.location.search)),
      referrer: document.referrer,
      title: document.title,
      screen: config.get('context.captureScreen') ? {
        width: window.screen.width,
        height: window.screen.height
      } : undefined,
      userAgent: config.get('context.captureUserAgent') ? navigator.userAgent : undefined
    };
  }

  plugin.expose({
    context: {
      get() {
        return captureContext();
      }
    }
  });

  // Auto-capture on ready
  if (config.get('context.autoCapture')) {
    instance.on('sdk:ready', () => {
      plugin.emit('context:captured', captureContext());
    });
  }
};
```

**Key patterns**:
- Auto-capture vs on-demand
- Browser API integration
- Configurable capture fields
- Event emission for captured data

### 4. Poll Plugin - Condition Waiting

**Purpose**: Wait for external scripts or DOM elements.

```typescript
export const pollPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('poll');

  plugin.defaults({
    poll: {
      interval: 100,  // Check every 100ms
      timeout: 5000   // Give up after 5s
    }
  });

  plugin.expose({
    poll: {
      waitFor(
        condition: () => boolean,
        options?: { interval?: number; timeout?: number }
      ): Promise<void> {
        const interval = options?.interval || config.get('poll.interval');
        const timeout = options?.timeout || config.get('poll.timeout');

        return new Promise((resolve, reject) => {
          const startTime = Date.now();

          const check = () => {
            if (condition()) {
              plugin.emit('poll:resolved');
              resolve();
            } else if (Date.now() - startTime > timeout) {
              plugin.emit('poll:timeout');
              reject(new Error('Poll timeout'));
            } else {
              setTimeout(check, interval);
            }
          };

          check();
        });
      },

      element(selector: string, options?: any): Promise<Element> {
        return this.waitFor(() => document.querySelector(selector) !== null, options)
          .then(() => document.querySelector(selector)!);
      }
    }
  });
};
```

**Key patterns**:
- Promise-based API
- Timeout handling
- Interval checking
- Specialized helpers (element polling)

### 5. Queue Plugin - Batching

**Purpose**: Batch and queue events.

```typescript
export const queuePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('queue');

  const queue: any[] = [];
  let flushTimer: NodeJS.Timeout | null = null;

  plugin.defaults({
    queue: {
      maxSize: 10,
      flushInterval: 5000,
      persist: false
    }
  });

  function flush() {
    if (queue.length === 0) return;

    const batch = [...queue];
    queue.length = 0; // Clear queue

    plugin.emit('queue:flush', batch);

    if (flushTimer) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
  }

  function scheduleFlu sh() {
    if (flushTimer) return;

    const interval = config.get('queue.flushInterval');
    flushTimer = setTimeout(flush, interval);
  }

  plugin.expose({
    queue: {
      add(item: any) {
        queue.push(item);
        plugin.emit('queue:add', item);

        // Flush if max size reached
        if (queue.length >= config.get('queue.maxSize')) {
          flush();
        } else {
          scheduleFlush();
        }
      },

      flush() {
        flush();
      },

      get length() {
        return queue.length;
      }
    }
  });

  // Flush on destroy
  instance.on('sdk:destroy', () => {
    flush();
  });
};
```

**Key patterns**:
- In-memory queue
- Size-based and time-based flushing
- Manual flush option
- Auto-flush on destroy

### 6. Transport Plugin - HTTP Abstraction

**Purpose**: HTTP transport abstraction.

```typescript
export const transportPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('transport');

  plugin.defaults({
    transport: {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      preferBeacon: false
    }
  });

  plugin.expose({
    transport: {
      send(options: TransportOptions): Promise<void> {
        const { url, method, data, transport } = options;

        // Beacon for unload events
        if (transport === 'beacon' || config.get('transport.preferBeacon')) {
          navigator.sendBeacon(url, JSON.stringify(data));
          plugin.emit('transport:sent', { url, method: 'POST', transport: 'beacon' });
          return Promise.resolve();
        }

        // Fetch for normal requests
        return fetch(url, {
          method: method || config.get('transport.method'),
          headers: config.get('transport.headers'),
          body: JSON.stringify(data)
        })
          .then((response) => {
            plugin.emit('transport:sent', { url, method, transport: 'fetch' });
            return response;
          })
          .catch((error) => {
            plugin.emit('transport:error', { url, error });
            throw error;
          });
      }
    }
  });
};
```

**Key patterns**:
- Multiple transport methods (fetch, beacon)
- Automatic selection based on context
- Error handling and retry
- Event emission for observability

## Testing Patterns

### Unit Tests (Vitest + jsdom)

Mock browser APIs:

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('storagePlugin', () => {
  beforeEach(() => {
    // Mock localStorage
    const storage = new Map<string, string>();
    global.localStorage = {
      getItem: vi.fn((key) => storage.get(key) ?? null),
      setItem: vi.fn((key, value) => storage.set(key, value)),
      removeItem: vi.fn((key) => storage.delete(key)),
      clear: vi.fn(() => storage.clear()),
      key: vi.fn(),
      length: 0
    };
  });

  it('should store and retrieve values', () => {
    const sdk = new SDK({ aid: 'test' });
    sdk.use(storagePlugin);

    sdk.storage.set('key', { value: 123 });
    expect(sdk.storage.get('key')).toEqual({ value: 123 });
  });
});
```

### E2E Tests (Playwright)

Test in real browsers:

```typescript
import { test, expect } from '@playwright/test';

test('storage persists across page reloads', async ({ page }) => {
  await page.goto('http://localhost:3000');

  // Set value
  await page.evaluate(() => {
    window.sdk.storage.set('key', 'value');
  });

  // Reload page
  await page.reload();

  // Check value persists
  const value = await page.evaluate(() => {
    return window.sdk.storage.get('key');
  });

  expect(value).toBe('value');
});
```

## Load Order Considerations

Some plugins may depend on others:

```typescript
// Correct order: storage before queue (if queue persists)
sdk
  .use(storagePlugin)
  .use(queuePlugin); // Queue may use storage for persistence

// Incorrect: queue before storage
sdk
  .use(queuePlugin) // Queue can't find storage!
  .use(storagePlugin);
```

**Best practice**: Document plugin dependencies in README.

## Key Files

- `/packages/plugins/src/storage/index.ts` - Storage plugin
- `/packages/plugins/src/consent/index.ts` - Consent plugin
- `/packages/plugins/src/context/index.ts` - Context plugin
- `/packages/plugins/src/poll/index.ts` - Poll plugin
- `/packages/plugins/src/queue/index.ts` - Queue plugin
- `/packages/plugins/src/transport/index.ts` - Transport plugin
- `/packages/plugins/src/index.ts` - Barrel export

## Anti-Patterns

- ❌ **External dependencies** - Keep plugins zero-dependency
- ❌ **Hardcoded config** - Use defaults + user config
- ❌ **Ignoring browser API unavailability** - Provide fallbacks
- ❌ **Not emitting events** - Plugins should be observable
- ❌ **Synchronous APIs for async operations** - Use Promises
- ❌ **Not testing in real browsers** - E2E tests required for browser features
- ❌ **Global state** - Use closures, not global variables
- ❌ **Missing JSDoc** - Document all plugin APIs

## Status

**Phase 2: ✅ Complete**

- All 6 essential plugins implemented
- >90% test coverage achieved
- E2E tests validate browser integration
- Ready for Phase 3 (Plugin Extensibility)
