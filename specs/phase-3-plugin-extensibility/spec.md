# Phase 3: Plugin Extensibility

**Status:** Planning  
**Target Start:** TBD  
**Estimated Duration:** 1-2 days

---

## Overview

Enable plugins to extend other plugins through explicit capability sharing. This phase adds plugin-to-plugin composition patterns, allowing plugins to provide shared utilities (logging, metrics, validation) and middleware patterns (consent, rate limiting) that other plugins can consume.

**Key Innovation**: Unlike Phase 1 (SDK provides capabilities to plugins), Phase 3 enables **plugins to provide capabilities to other plugins**, creating a composable plugin ecosystem.

## Goals

### Primary Goals

1. **Plugin-to-Plugin Capabilities** - Plugins can extend other plugins via `hold()`
2. **Explicit Dependencies** - Plugins can check for capabilities before using them
3. **Shared Utilities** - Common patterns (logging, validation) shared across plugins
4. **Middleware Patterns** - Plugins can wrap/intercept other plugins' methods
5. **No Lock-In** - Users can replace any plugin with their own implementation

### Success Criteria

- [ ] Plugins can register capabilities via `hold()`
- [ ] Plugins can check capability availability via `hasCapability()`
- [ ] Logging plugin demonstrates cross-cutting utility pattern
- [ ] Example shows consent plugin wrapping other plugin methods
- [ ] Load order validation prevents runtime errors
- [ ] TypeScript provides autocomplete for held capabilities
- [ ] Documentation covers dependency patterns and best practices
- [ ] >90% test coverage for capability system

---

## Architecture

### Core Concept: Two API Surfaces

SDK Kit plugins have **two distinct API surfaces**:

1. **User-Facing API** (`expose()`) - Methods become available on SDK instance
   - Users call: `sdk.track()`, `sdk.storage.get()`
   - Defined by: `plugin.expose({ methodName() {...} })`

2. **Plugin-Facing API** (`hold()`) - Methods become available to other plugins
   - Plugins call: `plugin.log()`, `plugin.validate()`
   - Defined by: `plugin.hold({ methodName() {...} })`

```typescript
// Logging plugin provides capability to other plugins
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

// Storage plugin uses logging capability
function storagePlugin(plugin, instance, config) {
  plugin.ns('storage');
  
  // Check if logging is available
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available - logs disabled');
  }
  
  plugin.log?.('info', 'Storage initialized'); // Optional chaining for safety
  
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

SDK tracks all registered capabilities in a central registry:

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
          this.capabilities.set(name, fn.bind(plugin));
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

---

## Use Cases

### Use Case 1: Cross-Cutting Utilities (Logging)

**Problem**: Multiple plugins need to log operations, but duplicating logging code violates DRY.

**Solution**: Logging plugin provides `plugin.log()` to all plugins.

```typescript
// Logging plugin (load first)
function loggingPlugin(plugin, instance, config) {
  plugin.ns('logging');
  
  plugin.defaults({
    logging: { enabled: true, level: 'info' }
  });
  
  plugin.hold({
    log(level: string, message: string, data?: any) {
      if (!config.get('logging.enabled')) return;
      const namespace = this.namespace || 'sdk';
      console.log(`[${namespace}] ${message}`, data || '');
      plugin.emit('log:entry', { level, message, data, namespace });
    }
  });
}

// Storage plugin uses it
function storagePlugin(plugin, instance, config) {
  plugin.ns('storage');
  
  plugin.log('info', 'Storage initialized');
  
  plugin.expose({
    storage: {
      set(key, value) {
        plugin.log('debug', 'Storage set', { key, value });
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
  });
}
```

**Load order**: `sdk.use(loggingPlugin).use(storagePlugin)`

### Use Case 2: Middleware Pattern (Consent)

**Problem**: Need to intercept and conditionally block plugin methods based on user consent.

**Solution**: Consent plugin provides `plugin.mustConsent()` that wraps methods.

```typescript
// Consent plugin
function consentPlugin(plugin, instance, config) {
  plugin.ns('consent');
  
  let hasConsent = false;
  
  plugin.hold({
    mustConsent(methods: Record<string, Function>) {
      return Object.fromEntries(
        Object.entries(methods).map(([name, fn]) => [
          name,
          (...args) => {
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
    }
  });
}

// Tracking plugin wraps methods
function trackingPlugin(plugin, instance, config) {
  plugin.ns('tracking');
  
  const methods = plugin.mustConsent({
    track(event, properties) {
      // Only runs if consent granted
      fetch('/api/track', {
        method: 'POST',
        body: JSON.stringify({ event, properties })
      });
    }
  });
  
  plugin.expose(methods);
}
```

### Use Case 3: Validation Utilities

**Problem**: Multiple plugins need to validate configuration/data schemas.

**Solution**: Validation plugin provides `plugin.validate()`.

```typescript
// Validation plugin
function validationPlugin(plugin, instance, config) {
  plugin.ns('validation');
  
  plugin.hold({
    validate(schema: any, data: any): { valid: boolean; errors: string[] } {
      // Simple validation logic (could use zod, yup, etc.)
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
}

// Transport plugin validates requests
function transportPlugin(plugin, instance, config) {
  plugin.ns('transport');
  
  plugin.expose({
    send(request: any) {
      const result = plugin.validate?.(
        { url: 'string', method: 'string' },
        request
      );
      
      if (result && !result.valid) {
        throw new Error(`Invalid request: ${result.errors.join(', ')}`);
      }
      
      // Send request...
    }
  });
}
```

---

## Scope

### In Scope (Phase 3)

- ✅ `hold()` method for registering plugin capabilities
- ✅ `hasCapability()` for checking capability availability
- ✅ Capability registry in SDK core
- ✅ Logging plugin as reference implementation
- ✅ Documentation for dependency patterns
- ✅ TypeScript augmentation for type safety
- ✅ Unit tests for capability system
- ✅ Load order best practices guide

### Out of Scope (Future Phases)

- ❌ Declarative dependency metadata (e.g., `plugin.requires = ['logging']`)
- ❌ Automatic dependency resolution/ordering
- ❌ Plugin marketplace/registry
- ❌ Build-time plugin bundling
- ❌ Hot plugin reload/replacement

---

## API Surface

### New Plugin Capabilities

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
   * Methods are added to Plugin.prototype.
   */
  hold(methods: Record<string, Function>): void;
  
  /**
   * Check if a capability has been registered.
   * Use this to validate dependencies before calling held methods.
   */
  hasCapability(name: string): boolean;
}
```

### Example: Minimal Logging Plugin

```typescript
export const loggingPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('logging');
  
  plugin.defaults({
    logging: {
      enabled: true,
      console: true,
      level: 'info',
    }
  });
  
  plugin.hold({
    log(level: string, message: string, data?: any) {
      if (!config.get('logging.enabled')) return;
      
      const namespace = this.namespace || 'sdk';
      
      if (config.get('logging.console')) {
        console.log(`[${namespace}] ${message}`, data || '');
      }
      
      plugin.emit('log:entry', { level, message, data, namespace });
    }
  });
};
```

### Example: Plugin Using Logging

```typescript
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');
  
  // Validate dependency (optional but recommended)
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging plugin not loaded - logs will be disabled');
  }
  
  plugin.log?.('info', 'Storage plugin initialized');
  
  plugin.expose({
    storage: {
      set(key: string, value: any) {
        plugin.log?.('debug', 'Storage set', { key, value });
        localStorage.setItem(key, JSON.stringify(value));
      },
      
      get(key: string): any {
        plugin.log?.('debug', 'Storage get', { key });
        const value = localStorage.getItem(key);
        return value ? JSON.parse(value) : undefined;
      }
    }
  });
};
```

---

## Non-Functional Requirements

### Performance

- **Capability registration**: < 1ms per capability
- **Capability check**: < 0.01ms (Map lookup)
- **Bundle size**: < 500 bytes for core capability system

### Developer Experience

- **Type safety**: TypeScript augmentation for held capabilities
- **Error messages**: Clear warnings when capabilities conflict or missing
- **Documentation**: Each official plugin documents dependencies
- **Examples**: Reference implementations for common patterns

### Compatibility

- **Load order**: Capabilities must be registered before use (documented)
- **Optional dependencies**: Plugins can gracefully degrade if capability missing
- **Namespace isolation**: `this.namespace` available in held methods

---

## Risks & Mitigations

### Risk 1: Load Order Confusion

**Impact**: High  
**Probability**: Medium  
**Risk**: Users load plugins in wrong order, capabilities not available.

**Mitigation**:
- `hasCapability()` allows plugins to check before using
- Clear warnings when capability accessed but not registered
- Documentation emphasizes load order in examples
- Consider adding init-time validation in future phases

### Risk 2: Prototype Pollution Concerns

**Impact**: Low  
**Probability**: Low  
**Risk**: Adding methods to `Plugin.prototype` could cause conflicts.

**Mitigation**:
- Warn when capability name conflicts
- Registry tracks all registered capabilities
- Namespacing conventions (e.g., `log`, `validate` are generic enough)
- TypeScript can detect conflicts at compile time

### Risk 3: Hidden Dependencies

**Impact**: Medium  
**Probability**: Medium  
**Risk**: Plugin dependencies not visible in code, hard to debug.

**Mitigation**:
- Optional chaining (`plugin.log?.()`) makes missing capabilities safe
- `hasCapability()` for explicit checks
- Documentation template includes "Dependencies" section
- Future: Consider declarative dependencies

---

## Implementation Plan

### Phase 3.1: Core Capability System (4 hours)

**Tasks**:
1. Add `hold()` method to Plugin interface
2. Add `hasCapability()` method to Plugin interface
3. Implement capability registry in SDK class
4. Add warning for capability conflicts
5. Update TypeScript types
6. Write unit tests for capability system

**Deliverables**:
- `hold()` and `hasCapability()` working
- Tests covering registration, conflicts, checking
- TypeScript types updated

### Phase 3.2: Logging Plugin (2 hours)

**Tasks**:
1. Create `@prosdevlab/sdk-kit-plugins/logging` package
2. Implement logging plugin using `hold()`
3. Support console, events, structured output
4. Write unit tests
5. Write README with usage examples

**Deliverables**:
- Working logging plugin
- Tests for all log levels, config options
- Documentation

### Phase 3.3: Update Existing Plugins (2 hours)

**Tasks**:
1. Update storage plugin to use `plugin.log()`
2. Update transport plugin to use `plugin.log()`
3. Update queue plugin to use `plugin.log()`
4. Update all plugins to check `hasCapability('log')`
5. Update tests

**Deliverables**:
- All official plugins use logging
- No breaking changes to user APIs
- Tests pass

### Phase 3.4: Documentation (2 hours)

**Tasks**:
1. Write "Plugin Dependencies" guide
2. Document `hold()` and `hasCapability()` in API docs
3. Add load order examples
4. Create dependency pattern cookbook
5. Update plugin development guide

**Deliverables**:
- Comprehensive dependency docs
- Examples for common patterns
- Best practices guide

**Total Estimated Time**: 10 hours (~1-2 days)

---

## Success Metrics

### Technical Metrics

- [ ] Capability registration overhead < 1ms
- [ ] Zero runtime errors in capability system tests
- [ ] TypeScript autocomplete works for held capabilities
- [ ] All official plugins use logging consistently

### Developer Experience Metrics

- [ ] Plugin developers can understand `hold()` from docs alone
- [ ] Load order errors are clear and actionable
- [ ] Common patterns (logging, validation) have copy-paste examples
- [ ] Community feedback: "Easy to extend plugins"

---

## Related Documents

- [Phase 1: Core SDK](../phase-1-core-sdk/spec.md) - Foundation for capability injection
- [Phase 2: Essential Plugins](../phase-2-essential-plugins/spec.md) - Plugins that will use extensibility
- [Plugin Development Guide](../../docs/) - How to write plugins

---

## Appendix: Pattern Comparison

### Pattern 1: Instance-Based (Current Phase 2)

```typescript
// Storage uses instance
function storagePlugin(plugin, instance, config) {
  plugin.expose({
    storage: {
      set(key, value) {
        instance.log?.('debug', 'set', { key }); // Verbose
      }
    }
  });
}
```

**Issues**: Verbose optional chaining, unclear if logging available.

### Pattern 2: Plugin-Based (Phase 3)

```typescript
// Storage uses plugin capability
function storagePlugin(plugin, instance, config) {
  if (!plugin.hasCapability('log')) {
    console.warn('Logging not available');
  }
  
  plugin.expose({
    storage: {
      set(key, value) {
        plugin.log('debug', 'set', { key }); // Clean
      }
    }
  });
}
```

**Benefits**: Clean syntax, explicit dependency checking, type-safe.
