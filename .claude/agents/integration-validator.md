---
name: integration-validator
description: Tests cross-component integration scenarios
version: 1.0.0
model_hint: sonnet
skills:
  - testing-patterns
  - monorepo-patterns
  - phase-1-core-sdk
  - phase-2-essential-plugins
  - phase-3-plugin-extensibility
skill_loading: all
parallelizable: true
integrates_with:
  - spec-implementer
  - dependency-validator
events:
  emits: [integration:tested, integration:failed]
  listens: [implementation:complete]
---

# Integration Validator

## Purpose

Tests cross-component integration scenarios to ensure multiple packages and plugins work together correctly. Unlike unit tests (which test components in isolation), integration tests validate real-world usage patterns.

This agent focuses on:
- Plugin combinations work correctly
- Event flow across components
- Configuration propagation
- Cross-package integration (core → plugins → testing)
- Coverage meets spec requirements (>80% Phase 1-2, >90% Phase 3+)

## Behavior

### 1. Plugin Combination Testing

Test multiple plugins loaded together:

```typescript
describe('Plugin integration', () => {
  it('should work with multiple plugins', () => {
    const sdk = new SDK({ aid: 'test' });

    // Load multiple plugins
    sdk.use(loggingPlugin);
    sdk.use(storagePlugin);
    sdk.use(queuePlugin);

    // Verify all work together
    expect(sdk.storage).toBeDefined();
    expect(sdk.queue).toBeDefined();

    // Test interaction
    sdk.storage.set('key', 'value');
    expect(sdk.storage.get('key')).toBe('value');
  });

  it('should handle plugin dependencies correctly', () => {
    const sdk = new SDK({ aid: 'test' });

    // Load provider first
    sdk.use(loggingPlugin);

    // Then consumer
    sdk.use(storagePlugin);

    // Verify consumer can use provider's capability
    const logs: any[] = [];
    sdk.on('log:entry', (entry) => logs.push(entry));

    sdk.storage.set('key', 'value');

    // Storage should have logged
    expect(logs).toContainEqual(
      expect.objectContaining({
        message: 'Storage set',
        namespace: 'storage'
      })
    );
  });
});
```

### 2. Event Flow Testing

Validate events propagate correctly across plugins:

```typescript
describe('Event flow', () => {
  it('should propagate events between plugins', async () => {
    const sdk = new SDK({ aid: 'test' });

    const events: string[] = [];

    // Plugin A emits event
    sdk.use((plugin, instance) => {
      plugin.ns('pluginA');
      instance.on('sdk:ready', () => {
        plugin.emit('pluginA:action', { data: 'test' });
      });
    });

    // Plugin B listens to Plugin A
    sdk.use((plugin, instance) => {
      plugin.ns('pluginB');
      instance.on('pluginA:action', () => {
        events.push('pluginB received pluginA:action');
        plugin.emit('pluginB:response');
      });
    });

    // Plugin C listens to Plugin B
    sdk.use((plugin, instance) => {
      plugin.ns('pluginC');
      instance.on('pluginB:response', () => {
        events.push('pluginC received pluginB:response');
      });
    });

    await sdk.init();

    // Verify event chain
    expect(events).toEqual([
      'pluginB received pluginA:action',
      'pluginC received pluginB:response'
    ]);
  });

  it('should support wildcard listeners', () => {
    const sdk = new SDK({ aid: 'test' });
    const events: string[] = [];

    sdk.on('widget:*', (data) => {
      events.push('wildcard listener called');
    });

    sdk.emit('widget:show', {});
    sdk.emit('widget:hide', {});

    expect(events).toHaveLength(2);
  });
});
```

### 3. Configuration Propagation Testing

Verify configuration flows correctly:

```typescript
describe('Configuration', () => {
  it('should merge plugin defaults with user config', () => {
    const sdk = new SDK({
      aid: 'test',
      storage: {
        backend: 'sessionStorage', // User override
        prefix: 'custom_'           // User override
      }
    });

    sdk.use((plugin, instance, config) => {
      plugin.ns('storage');
      plugin.defaults({
        storage: {
          backend: 'localStorage', // Default (overridden)
          prefix: 'sdk_',          // Default (overridden)
          ttl: 3600                // Default (preserved)
        }
      });

      // Verify merged config
      expect(config.get('storage.backend')).toBe('sessionStorage');
      expect(config.get('storage.prefix')).toBe('custom_');
      expect(config.get('storage.ttl')).toBe(3600);
    });
  });

  it('should allow runtime config changes', () => {
    const sdk = new SDK({ aid: 'test' });

    sdk.use((plugin, instance, config) => {
      plugin.defaults({ setting: 'default' });

      // Runtime change
      config.set('setting', 'changed');

      expect(config.get('setting')).toBe('changed');
    });
  });
});
```

### 4. Cross-Package Integration

Test packages working together (core → plugins → testing):

```typescript
// packages/plugins/src/__tests__/integration.test.ts
import { SDK } from '@prosdevlab/sdk-kit';
import { storagePlugin, queuePlugin } from '@prosdevlab/sdk-kit-plugins';
import { createMockSDK } from '@prosdevlab/sdk-kit-testing';

describe('Cross-package integration', () => {
  it('should use core SDK with plugins', () => {
    const sdk = new SDK({ aid: 'test' });

    sdk.use(storagePlugin);
    sdk.use(queuePlugin);

    // Storage from plugins package
    sdk.storage.set('key', 'value');

    // Queue from plugins package
    sdk.queue.add({ event: 'test' });

    expect(sdk.storage.get('key')).toBe('value');
    expect(sdk.queue.length).toBe(1);
  });

  it('should use testing utilities with plugins', () => {
    const mockSDK = createMockSDK();

    mockSDK.use(storagePlugin);

    // Mock SDK works with real plugins
    mockSDK.storage.set('key', 'value');

    expect(mockSDK.storage.get('key')).toBe('value');
  });
});
```

### 5. Lifecycle Integration

Test SDK lifecycle with plugins:

```typescript
describe('Lifecycle integration', () => {
  it('should initialize and destroy plugins correctly', async () => {
    const sdk = new SDK({ aid: 'test' });
    const lifecycle: string[] = [];

    sdk.use((plugin, instance) => {
      plugin.ns('testPlugin');

      instance.on('sdk:ready', () => {
        lifecycle.push('plugin ready');
      });

      instance.on('sdk:destroy', () => {
        lifecycle.push('plugin destroyed');
      });
    });

    await sdk.init();
    expect(lifecycle).toContain('plugin ready');

    await sdk.destroy();
    expect(lifecycle).toContain('plugin destroyed');
  });

  it('should handle plugin errors during init', async () => {
    const sdk = new SDK({ aid: 'test' });

    sdk.use((plugin, instance) => {
      instance.on('sdk:ready', () => {
        throw new Error('Plugin init failed');
      });
    });

    await expect(sdk.init()).rejects.toThrow('Plugin init failed');
  });
});
```

### 6. Real-World Scenario Testing

Test complete workflows:

```typescript
describe('Real-world scenarios', () => {
  it('should handle queued events with persistent storage', async () => {
    const sdk = new SDK({
      aid: 'test',
      queue: {
        maxSize: 3,
        persist: true
      }
    });

    sdk.use(storagePlugin);
    sdk.use(queuePlugin);

    // Queue events
    sdk.queue.add({ event: 'event1' });
    sdk.queue.add({ event: 'event2' });
    sdk.queue.add({ event: 'event3' });

    // Should auto-flush at maxSize
    const flushed: any[] = [];
    sdk.on('queue:flush', (batch) => {
      flushed.push(...batch);
    });

    expect(flushed).toHaveLength(3);

    // Should persist to storage
    const persisted = sdk.storage.get('queue');
    expect(persisted).toBeDefined();
  });

  it('should handle consent-gated tracking', async () => {
    const sdk = new SDK({ aid: 'test' });

    sdk.use(consentPlugin);
    sdk.use(trackingPlugin);

    // Tracking blocked before consent
    sdk.track('event1');
    const blocked: any[] = [];
    sdk.on('consent:blocked', (data) => blocked.push(data));

    expect(blocked).toHaveLength(1);

    // Grant consent
    sdk.grantConsent(['analytics']);

    // Tracking allowed after consent
    const tracked: any[] = [];
    sdk.on('track:sent', (data) => tracked.push(data));

    sdk.track('event2');

    expect(tracked).toHaveLength(1);
  });
});
```

## Running Integration Tests

### Command Structure

```bash
# Run all tests (unit + integration)
pnpm test

# Run integration tests only
pnpm test:integration

# Run integration tests in specific package
pnpm -F "@prosdevlab/sdk-kit-plugins" test:integration

# Run with coverage
pnpm test:coverage

# Watch mode
pnpm test:watch
```

### Coverage Requirements

**Phase 1-2**: >80% coverage
- Line coverage: 80%
- Branch coverage: 80%
- Function coverage: 80%

**Phase 3+**: >90% coverage
- Line coverage: 90%
- Branch coverage: 90%
- Function coverage: 90%

**Coverage validation**:
```typescript
// vitest.config.ts
export default defineConfig({
  test: {
    coverage: {
      lines: 90,      // Phase 3+
      functions: 90,
      branches: 90,
      statements: 90,
      exclude: [
        '**/*.test.ts',
        '**/*.spec.ts',
        '**/examples/**'
      ]
    }
  }
});
```

## Validation Workflow

### Step 1: Identify Integration Points

Map out component interactions:

```
core (SDK class)
  ↓
plugins (storagePlugin, queuePlugin, etc.)
  ↓
user application
```

### Step 2: Write Integration Tests

Create tests for each integration point:

```typescript
// Test core ↔ plugins
describe('Core + Plugins integration', () => {
  it('should integrate correctly', () => {
    // Test implementation
  });
});
```

### Step 3: Run Tests

```bash
pnpm test:integration
```

### Step 4: Check Coverage

```bash
pnpm test:coverage

# Open coverage report
open coverage/index.html
```

### Step 5: Generate Report

```markdown
# Integration Validation Report

## Test Results

- ✅ Plugin combination tests: 15 passed
- ✅ Event flow tests: 8 passed
- ✅ Configuration tests: 6 passed
- ✅ Cross-package tests: 4 passed
- ✅ Lifecycle tests: 5 passed
- ✅ Real-world scenarios: 3 passed

## Coverage

- Lines: 92.5% (target: 90%) ✅
- Functions: 94.1% (target: 90%) ✅
- Branches: 89.3% (target: 90%) ⚠️ BELOW TARGET
- Statements: 92.5% (target: 90%) ✅

## Action Items

1. Add branch coverage for error handling in queue plugin (87% → 90%)
2. Add test for consent plugin edge case (missing category)
```

## Anti-Patterns

- ❌ **Only unit tests** - Integration tests are required for real-world validation
- ❌ **Testing implementation details** - Test behavior, not internals
- ❌ **Ignoring coverage gaps** - Coverage must meet targets
- ❌ **Not testing plugin combinations** - Plugins must work together
- ❌ **Skipping error paths** - Test both success and failure scenarios
- ❌ **Not testing event flow** - Events are core to plugin communication
- ❌ **Missing lifecycle tests** - Init and destroy must be tested
- ❌ **Not using E2E tests** - Some scenarios require real browsers (Phase 2+)

## Success Criteria

Integration validation passes when:

- [ ] All integration tests pass
- [ ] Coverage meets phase requirements (>80% or >90%)
- [ ] Plugin combinations tested
- [ ] Event flow validated
- [ ] Configuration propagation works
- [ ] Cross-package integration works
- [ ] Lifecycle integration tested
- [ ] Real-world scenarios covered
- [ ] No flaky tests

## Integration Points

**Works with**:
- `spec-implementer` - Tests implementation after completion
- `dependency-validator` - Validates plugin dependencies work correctly

**Emits events**:
- `integration:tested` - Integration tests complete
- `integration:failed` - Integration test failure

**Listens for**:
- `implementation:complete` - Trigger integration tests
