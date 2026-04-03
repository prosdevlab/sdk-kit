---
name: phase-1-core-sdk
description: Core SDK implementation patterns with functional plugin architecture
version: 1.0.0
phase: 1
spec_files:
  - specs/phase-1-core-sdk/spec.md
  - specs/phase-1-core-sdk/plan.md
  - specs/phase-1-core-sdk/tasks.md
concepts:
  - functional-plugins
  - capability-injection
  - event-system-with-wildcards
  - namespace-based-config
  - lifecycle-hooks
detection:
  patterns: ["packages/core/"]
  files: ["packages/core/src/**/*.ts"]
---

# Phase 1: Core SDK

## Core Concepts

Phase 1 establishes the **foundational SDK framework** with a functional plugin architecture. All future phases build on these patterns.

### Plugin Function Signature

**Critical Pattern**: Plugins are **functions**, not classes.

```typescript
function myPlugin(
  plugin: Plugin,    // Capabilities: ns, defaults, expose, emit, on, off
  instance: SDK,     // SDK instance: get, on, emit
  config: Config     // Config object: get, set
): void {
  plugin.ns('my.plugin');
  plugin.defaults({ my: { setting: 'value' } });
  plugin.expose({ myMethod() {} });
  instance.on('sdk:ready', () => {});
}
```

**Three parameters**:
1. `plugin` - Capabilities the plugin can use (from SDK)
2. `instance` - SDK instance for reading state/listening to events
3. `config` - Configuration object (read/write)

### Five Base Capabilities

Plugins receive capabilities via the `plugin` parameter (intersection type):

```typescript
interface Plugin extends
  Namespaced,   // plugin.ns(name): void
  Emitter,      // plugin.on/off/emit
  Defaulter,    // plugin.defaults(config): void
  Exposer,      // plugin.expose(api): void
  Requirer      // plugin.mustEnable(): void
{}
```

**1. Namespaced** - Set plugin namespace:
```typescript
plugin.ns('storage');
// Future log messages: "[storage] ..."
```

**2. Emitter** - Emit events:
```typescript
plugin.emit('storage:ready', { backend: 'localStorage' });
```

**3. Defaulter** - Set default config:
```typescript
plugin.defaults({
  storage: {
    backend: 'localStorage',
    prefix: 'sdk_'
  }
});
```

**4. Exposer** - Add methods to SDK instance:
```typescript
plugin.expose({
  storage: {
    get(key: string) { return localStorage.getItem(key); },
    set(key: string, value: string) { localStorage.setItem(key, value); }
  }
});
// Now available: sdk.storage.get('key')
```

**5. Requirer** - Mark plugin as required (prevent build-time exclusion):
```typescript
plugin.mustEnable();
// Prevents build tools from excluding this plugin
```

### Event System with Wildcards

```typescript
// Listen to specific event
sdk.on('widget:show', (data) => {});

// Listen to all events in namespace
sdk.on('widget:*', (data) => {});

// Listen to specific event across namespaces
sdk.on('*:show', (data) => {});

// Listen to all events
sdk.on('*', (data) => {});
```

**Implementation**: Events are matched by pattern, not just exact match.

### Configuration Management

**Hierarchical config** with dot notation:

```typescript
const sdk = new SDK({
  aid: 'abc123',
  storage: {
    backend: 'localStorage',
    prefix: 'myapp_'
  }
});

// Read nested values
sdk.config.get('storage.backend'); // 'localStorage'
sdk.config.get('storage.prefix');  // 'myapp_'

// Set values
sdk.config.set('storage.backend', 'sessionStorage');

// Plugin defaults merge with user config
plugin.defaults({ storage: { ttl: 3600 } });
// Final config: { backend: 'localStorage', prefix: 'myapp_', ttl: 3600 }
```

**Rule**: User config takes precedence over plugin defaults.

### Lifecycle Hooks

SDK emits lifecycle events that plugins can listen to:

```typescript
function myPlugin(plugin, instance, config) {
  // Listen for SDK ready
  instance.on('sdk:ready', () => {
    // SDK initialized, safe to access other plugins
  });

  // Listen for SDK destroy
  instance.on('sdk:destroy', () => {
    // Clean up resources
  });
}
```

**Standard events**:
- `sdk:ready` - SDK initialization complete
- `sdk:destroy` - SDK being destroyed
- `plugin:*` - Plugin-specific events

## Code Patterns

### Basic Plugin Structure

```typescript
import type { PluginFunction } from '@prosdevlab/sdk-kit';

export const myPlugin: PluginFunction = (plugin, instance, config) => {
  // 1. Set namespace
  plugin.ns('my.plugin');

  // 2. Set defaults
  plugin.defaults({
    my: {
      setting: 'default-value'
    }
  });

  // 3. Expose public API
  plugin.expose({
    myMethod() {
      return config.get('my.setting');
    }
  });

  // 4. Listen to lifecycle events
  instance.on('sdk:ready', () => {
    plugin.emit('my:ready');
  });
};
```

**Order matters**:
1. Namespace first (for logging/debugging)
2. Defaults second (before they're needed)
3. Expose API third
4. Lifecycle hooks last

### SDK Initialization

```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { storagePlugin } from './plugins/storage';

// Create SDK instance
const sdk = new SDK({
  aid: 'my-account-id',
  cid: 'customer-123'
});

// Register plugins
sdk.use(storagePlugin);

// Initialize
await sdk.init();

// Use plugin APIs
sdk.storage.set('key', 'value');

// Clean up
await sdk.destroy();
```

### Plugin Registration

```typescript
class SDK {
  use(pluginFn: PluginFunction): this {
    // Create plugin capabilities object
    const plugin: Plugin = {
      ns: (name) => { /* ... */ },
      defaults: (cfg) => { /* ... */ },
      expose: (api) => { /* ... */ },
      emit: (event, data) => { /* ... */ },
      on: (event, handler) => { /* ... */ },
      off: (event, handler) => { /* ... */ },
      mustEnable: () => { /* ... */ }
    };

    // Call plugin function with capabilities
    pluginFn(plugin, this, this.config);

    return this; // Allow chaining
  }
}
```

**Pattern**: Capability injection via function parameters, not class inheritance.

### Exposing Nested APIs

```typescript
// Single method
plugin.expose({
  track(event: string) {
    // ...
  }
});
// Usage: sdk.track('pageview')

// Nested object (preferred for multiple methods)
plugin.expose({
  storage: {
    get(key: string) { /* ... */ },
    set(key: string, value: string) { /* ... */ },
    remove(key: string) { /* ... */ }
  }
});
// Usage: sdk.storage.get('key')
```

**Rule**: Expose objects for multiple related methods, expose functions directly for single methods.

### Event-Driven Communication

```typescript
// Plugin A emits event
function pluginA(plugin, instance, config) {
  plugin.ns('pluginA');

  plugin.expose({
    doSomething() {
      plugin.emit('pluginA:action', { data: 'value' });
    }
  });
}

// Plugin B listens to event
function pluginB(plugin, instance, config) {
  plugin.ns('pluginB');

  instance.on('pluginA:action', (data) => {
    console.log('Plugin A did something:', data);
  });
}
```

**Pattern**: Plugins communicate via events, not direct function calls.

## Testing Requirements

### Unit Tests

- **Coverage**: >80% (Phase 1 achieved 98.97%)
- **Framework**: Vitest with jsdom
- **Location**: Colocated `*.test.ts` files

```typescript
import { describe, it, expect } from 'vitest';
import { SDK } from './sdk';

describe('SDK', () => {
  it('should register plugins', () => {
    const sdk = new SDK({ aid: 'test' });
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

### Integration Tests

Test multiple components working together:

```typescript
describe('SDK with plugins', () => {
  it('should allow plugins to communicate via events', () => {
    const sdk = new SDK({ aid: 'test' });
    const listener = vi.fn();

    sdk.use((plugin) => {
      plugin.ns('emitter');
      instance.on('sdk:ready', () => {
        plugin.emit('custom:event', { data: 'test' });
      });
    });

    sdk.use((plugin, instance) => {
      plugin.ns('listener');
      instance.on('custom:event', listener);
    });

    await sdk.init();

    expect(listener).toHaveBeenCalledWith({ data: 'test' });
  });
});
```

## Key Files

- `/packages/core/src/sdk.ts` - Main SDK class
- `/packages/core/src/types.ts` - TypeScript type definitions
- `/packages/core/src/emitter.ts` - Event emitter with wildcard support
- `/packages/core/src/config.ts` - Configuration management
- `/packages/core/src/index.ts` - Public exports

## Implementation Checklist

When implementing Phase 1 features:

- [ ] Define types first (types.ts)
- [ ] Implement capabilities (emitter, config)
- [ ] Implement SDK class with plugin registration
- [ ] Write unit tests (>80% coverage)
- [ ] Write integration tests
- [ ] Create example SDK
- [ ] Run `pnpm typecheck && pnpm test && pnpm lint`

## Anti-Patterns

- ❌ **Classes for plugins** - Use functions with injected capabilities
- ❌ **Direct plugin-to-plugin calls** - Use events for communication
- ❌ **Mutable config after init** - Config should be set during initialization
- ❌ **Synchronous init** - Use async/await for init() and destroy()
- ❌ **Missing namespace** - Always call plugin.ns() first
- ❌ **Accessing instance in expose methods** - Use closures over plugin/instance
- ❌ **Not returning `this` from use()** - Breaks method chaining
- ❌ **Wildcard emit** - Don't emit to `*`, emit to specific events

## Status

**Phase 1: ✅ Complete** (December 16-17, 2025)

- All success criteria met
- 98.97% test coverage achieved (exceeded 80% target)
- Example SDK demonstrates all features
- Ready for Phase 2 (Essential Plugins)
