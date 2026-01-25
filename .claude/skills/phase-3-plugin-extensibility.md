---
name: phase-3-plugin-extensibility
description: Plugin-to-plugin composition via hold() and hasCapability()
version: 1.0.0
phase: 3
spec_files:
  - specs/phase-3-plugin-extensibility/spec.md
  - specs/phase-3-plugin-extensibility/plan.md
  - specs/phase-3-plugin-extensibility/tasks.md
  - specs/phase-3-plugin-extensibility/decisions.md
  - specs/phase-3-plugin-extensibility/risks.md
concepts:
  - plugin-to-plugin-capabilities
  - capability-registry
  - dependency-checking
  - middleware-patterns
  - graceful-degradation
detection:
  patterns: ["hold\\(", "hasCapability\\("]
  files: ["packages/core/src/**/*.ts", "packages/plugins/src/**/*.ts"]
---

# Phase 3: Plugin Extensibility

## Core Concepts

Phase 3 enables **plugins to extend other plugins** through explicit capability sharing. This creates a composable plugin ecosystem where plugins can provide shared utilities (logging, validation) and middleware patterns (consent, rate limiting).

### Two API Surfaces

**Critical Distinction**: Plugins have two separate APIs:

1. **User-Facing API** (`expose()`) - Methods on SDK instance
   - Users call: `sdk.track()`, `sdk.storage.get()`
   - Defined by: `plugin.expose({ method() {...} })`

2. **Plugin-Facing API** (`hold()`) - Methods on plugin object
   - Plugins call: `plugin.log()`, `plugin.validate()`
   - Defined by: `plugin.hold({ method() {...} })`

```typescript
// Logging plugin provides capability to OTHER PLUGINS
function loggingPlugin(plugin, instance, config) {
  plugin.ns('logging');

  // Plugin-facing API (via hold)
  plugin.hold({
    log(level, message, data) {
      console.log(`[${this.namespace}] ${message}`, data);
    }
  });

  // User-facing API (via expose) - optional
  plugin.expose({
    log(level, message, data) {
      plugin.log(level, message, data);
    }
  });
}

// Storage plugin USES logging capability
function storagePlugin(plugin, instance, config) {
  plugin.ns('storage');

  // Check capability before using
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available - logs disabled');
  }

  // Safe usage with optional chaining
  plugin.log?.('info', 'Storage initialized');

  plugin.expose({
    storage: {
      set(key, value) {
        plugin.log?.('debug', 'Storage set', { key, value });
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
  });
}
```

### Capability Registry

SDK maintains a central registry of all held capabilities:

```typescript
class SDK {
  private capabilities = new Map<string, Function>();

  use(pluginFn: PluginFunction): this {
    const plugin: Plugin = {
      // ... existing capabilities ...

      hold(methods: Record<string, Function>) {
        for (const [name, fn] of Object.entries(methods)) {
          if (this.capabilities.has(name)) {
            console.warn(`Capability "${name}" already registered`);
          }
          // Bind function to plugin context for namespace access
          this.capabilities.set(name, fn.bind({ namespace: plugin.namespace }));
          // Add to Plugin prototype so all plugins can access
          Plugin.prototype[name] = this.capabilities.get(name);
        }
      },

      hasCapability(name: string): boolean {
        return this.capabilities.has(name);
      }
    };

    pluginFn(plugin, this, config);
    return this;
  }
}
```

**Key behaviors**:
- Capabilities are functions added to `Plugin.prototype`
- Methods are bound to plugin context (`this.namespace` available)
- Warnings issued for name conflicts
- `hasCapability()` checks registry before use

### Load Order Requirements

**CRITICAL**: Plugins that provide capabilities (`hold()`) must load **before** plugins that use them.

```typescript
// ✅ CORRECT: Logging loads first
sdk
  .use(loggingPlugin)   // Provides plugin.log()
  .use(storagePlugin);  // Uses plugin.log()

// ❌ INCORRECT: Storage loads before logging
sdk
  .use(storagePlugin)   // plugin.log() is undefined!
  .use(loggingPlugin);
```

**Mitigation strategies**:
1. Document dependencies in plugin README
2. Use `hasCapability()` to check before using
3. Use optional chaining (`plugin.log?.()`) for graceful degradation
4. Emit warnings when dependencies missing

### Namespace Context Binding

Held methods have access to the **calling plugin's namespace** via `this.namespace`:

```typescript
// Logging plugin
plugin.hold({
  log(level, message, data) {
    // this.namespace = namespace of plugin calling log()
    console.log(`[${this.namespace}] ${message}`, data);
  }
});

// Storage plugin calls log
plugin.ns('storage');
plugin.log('info', 'Initialized');
// Outputs: "[storage] Initialized"

// Transport plugin calls log
plugin.ns('transport');
plugin.log('info', 'Initialized');
// Outputs: "[transport] Initialized"
```

**Implementation**: Methods are bound to `{ namespace: callingPlugin.namespace }` dynamically.

## Use Case Patterns

### Pattern 1: Cross-Cutting Utilities (Logging)

**Purpose**: Provide shared functionality to all plugins.

```typescript
// Logging plugin (reference implementation)
export const loggingPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('logging');

  plugin.defaults({
    logging: {
      enabled: true,
      console: true,
      level: 'info' // debug, info, warn, error
    }
  });

  const levels = ['debug', 'info', 'warn', 'error'];

  plugin.hold({
    log(level: string, message: string, data?: any) {
      if (!config.get('logging.enabled')) return;

      const levelIndex = levels.indexOf(level);
      const minLevelIndex = levels.indexOf(config.get('logging.level'));

      if (levelIndex < minLevelIndex) return;

      const namespace = this.namespace || 'sdk';

      if (config.get('logging.console')) {
        console[level]?.(`[${namespace}] ${message}`, data || '');
      }

      plugin.emit('log:entry', { level, message, data, namespace });
    }
  });

  // Optional: Expose to users
  plugin.expose({
    log(level: string, message: string, data?: any) {
      plugin.log(level, message, data);
    }
  });
};
```

**Usage in other plugins**:

```typescript
function myPlugin(plugin, instance, config) {
  plugin.ns('my.plugin');

  // Check if available
  if (plugin.hasCapability('log')) {
    plugin.log('info', 'Plugin initialized');
  }

  plugin.expose({
    myMethod() {
      plugin.log?.('debug', 'Method called'); // Optional chaining
    }
  });
}
```

### Pattern 2: Middleware (Consent Wrapping)

**Purpose**: Intercept and conditionally execute methods.

```typescript
// Consent plugin provides mustConsent()
export const consentPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('consent');

  let hasConsent = false;

  plugin.hold({
    mustConsent(methods: Record<string, Function>) {
      return Object.fromEntries(
        Object.entries(methods).map(([name, fn]) => [
          name,
          (...args: any[]) => {
            if (!hasConsent) {
              plugin.emit('consent:blocked', { method: name });
              return;
            }
            return fn.apply(instance, args);
          }
        ])
      );
    }
  });

  plugin.expose({
    grantConsent() {
      hasConsent = true;
      plugin.emit('consent:granted');
    },

    isGranted() {
      return hasConsent;
    }
  });
};

// Tracking plugin wraps methods
function trackingPlugin(plugin, instance, config) {
  plugin.ns('tracking');

  const methods = {
    track(event: string, properties: any) {
      fetch('/api/track', {
        method: 'POST',
        body: JSON.stringify({ event, properties })
      });
    }
  };

  // Wrap with consent check
  const wrappedMethods = plugin.mustConsent?.(methods) || methods;

  plugin.expose(wrappedMethods);
}
```

### Pattern 3: Validation Utilities

**Purpose**: Provide shared validation logic.

```typescript
// Validation plugin
export const validationPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('validation');

  plugin.hold({
    validate(schema: Record<string, string>, data: any): { valid: boolean; errors: string[] } {
      const errors: string[] = [];

      for (const [key, type] of Object.entries(schema)) {
        if (typeof data[key] !== type) {
          errors.push(`${key}: expected ${type}, got ${typeof data[key]}`);
        }
      }

      return {
        valid: errors.length === 0,
        errors
      };
    }
  });
};

// Transport plugin uses validation
function transportPlugin(plugin, instance, config) {
  plugin.ns('transport');

  plugin.expose({
    send(request: any) {
      if (plugin.hasCapability('validate')) {
        const result = plugin.validate(
          { url: 'string', method: 'string' },
          request
        );

        if (!result.valid) {
          throw new Error(`Invalid request: ${result.errors.join(', ')}`);
        }
      }

      // Send request...
    }
  });
}
```

## Testing Requirements

### Unit Tests for Capability System

```typescript
import { describe, it, expect } from 'vitest';
import { SDK } from './sdk';

describe('Capability system', () => {
  it('should register capabilities via hold()', () => {
    const sdk = new SDK({ aid: 'test' });

    sdk.use((plugin) => {
      plugin.ns('provider');
      plugin.hold({
        myCapability() {
          return 'value';
        }
      });
    });

    sdk.use((plugin) => {
      plugin.ns('consumer');
      expect(plugin.hasCapability('myCapability')).toBe(true);
      expect(plugin.myCapability()).toBe('value');
    });
  });

  it('should warn on capability conflicts', () => {
    const spy = vi.spyOn(console, 'warn');
    const sdk = new SDK({ aid: 'test' });

    sdk.use((plugin) => {
      plugin.hold({ log() {} });
    });

    sdk.use((plugin) => {
      plugin.hold({ log() {} }); // Conflict!
    });

    expect(spy).toHaveBeenCalledWith('Capability "log" already registered');
  });

  it('should bind namespace context', () => {
    const sdk = new SDK({ aid: 'test' });
    let capturedNamespace: string | undefined;

    sdk.use((plugin) => {
      plugin.ns('provider');
      plugin.hold({
        capture() {
          capturedNamespace = this.namespace;
        }
      });
    });

    sdk.use((plugin) => {
      plugin.ns('consumer');
      plugin.capture();
    });

    expect(capturedNamespace).toBe('consumer');
  });
});
```

### Integration Tests for Plugin Dependencies

```typescript
describe('Plugin dependencies', () => {
  it('should allow plugins to use logging', () => {
    const sdk = new SDK({ aid: 'test' });
    const logs: any[] = [];

    // Logging plugin
    sdk.use((plugin) => {
      plugin.ns('logging');
      plugin.hold({
        log(level, message, data) {
          logs.push({ level, message, data, namespace: this.namespace });
        }
      });
    });

    // Storage plugin uses logging
    sdk.use((plugin) => {
      plugin.ns('storage');
      plugin.log('info', 'Storage initialized');
    });

    expect(logs).toEqual([
      { level: 'info', message: 'Storage initialized', data: undefined, namespace: 'storage' }
    ]);
  });
});
```

### Load Order Validation Tests

```typescript
describe('Load order', () => {
  it('should handle missing dependencies gracefully', () => {
    const sdk = new SDK({ aid: 'test' });
    const warnings: string[] = [];

    vi.spyOn(console, 'warn').mockImplementation((msg) => warnings.push(msg));

    sdk.use((plugin) => {
      plugin.ns('consumer');

      if (!plugin.hasCapability('log')) {
        console.warn('[consumer] Logging not available');
      }

      plugin.log?.('info', 'Test'); // Should not throw
    });

    expect(warnings).toContain('[consumer] Logging not available');
  });
});
```

## Active Risks

### Risk 1: Load Order Confusion ⚠️

**Impact**: High | **Probability**: Medium

Users may load plugins in wrong order, causing capabilities to be undefined.

**Mitigation**:
- Document dependencies clearly in plugin READMEs
- Use `hasCapability()` before accessing capabilities
- Use optional chaining (`plugin.log?.()`) for safety
- Emit warnings when dependencies missing

### Risk 2: Prototype Pollution ⚠️

**Impact**: Low | **Probability**: Low

Adding methods to `Plugin.prototype` could cause naming conflicts.

**Mitigation**:
- Warn when capability names conflict
- Track all registered capabilities in registry
- TypeScript can detect conflicts at compile time
- Use namespaced capability names if needed (e.g., `log`, `validate` are generic)

### Risk 3: Hidden Dependencies ⚠️

**Impact**: Medium | **Probability**: Medium

Plugin dependencies not visible in code, hard to debug.

**Mitigation**:
- Optional chaining makes missing capabilities safe
- `hasCapability()` for explicit checks
- Documentation template includes "Dependencies" section
- Future: Consider declarative dependency metadata

### Risk 4: Namespace Context Binding ⚠️

**Impact**: Medium | **Probability**: Low

`this.namespace` binding could fail or leak between plugins.

**Mitigation**:
- Bind methods dynamically to calling plugin's context
- Test namespace isolation thoroughly
- Document expected `this` context in capability definitions

### Risk 5: Type Safety Gaps ⚠️

**Impact**: Medium | **Probability**: Medium

TypeScript can't infer held capabilities without module augmentation.

**Mitigation**:
- Provide module augmentation examples
- Document TypeScript setup for plugin authors
- Export capability interfaces from plugins
- Use JSDoc for runtime documentation

## API Surface

### New Plugin Capabilities (Phase 3)

```typescript
interface Plugin extends
  Namespaced,
  Emitter,
  Defaulter,
  Exposer,
  Requirer,
  Extensible  // NEW
{}

interface Extensible {
  /**
   * Register capabilities that other plugins can use.
   * Methods are added to Plugin.prototype and bound to calling plugin's namespace.
   */
  hold(methods: Record<string, Function>): void;

  /**
   * Check if a capability has been registered.
   * Use before calling held methods to avoid runtime errors.
   */
  hasCapability(name: string): boolean;
}
```

## Key Files

- `/packages/core/src/sdk.ts` - Capability registry implementation
- `/packages/core/src/types.ts` - Extensible interface definition
- `/packages/plugins/src/logging/index.ts` - Reference logging plugin
- `/specs/phase-3-plugin-extensibility/risks.md` - Detailed risk analysis
- `/specs/phase-3-plugin-extensibility/decisions.md` - Design decisions

## Anti-Patterns

- ❌ **Loading consumer before provider** - Capabilities must be registered before use
- ❌ **Not checking hasCapability()** - Always validate dependencies exist
- ❌ **Not using optional chaining** - `plugin.log?.()` prevents runtime errors
- ❌ **Conflicting capability names** - Use unique, descriptive names
- ❌ **Held methods without namespace context** - Always use `this.namespace` for logging
- ❌ **Assuming capabilities exist** - Dependencies are optional, not required
- ❌ **Circular dependencies** - Plugins should not depend on each other circularly

## Status

**Phase 3: 📋 Planning** (Target: TBD)

- Specification complete with risk analysis
- Design decisions documented
- Ready for implementation
- Requires >90% test coverage (higher than Phase 1-2)
