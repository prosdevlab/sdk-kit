# Phase 3: Plugin Extensibility - Implementation Plan

**Status:** Planning  
**Target Start:** TBD  
**Estimated Duration:** 1-2 days (10 hours)

---

## Overview

This plan breaks down Phase 3 (Plugin Extensibility) into actionable tasks with time estimates and implementation guidance. The goal is to enable plugins to extend other plugins through explicit capability sharing.

## Implementation Strategy

### Core Principle

Add **plugin-to-plugin capabilities** without breaking existing Phase 1/2 functionality:
- New `hold()` method for providing capabilities
- New `hasCapability()` for checking dependencies
- Backward compatible (existing plugins continue working)
- Load order matters (document clearly)

### Phases

1. **Core System** (4 hours) - Add `hold()` and `hasCapability()` to SDK
2. **Logging Plugin** (2 hours) - Reference implementation using `hold()`
3. **Update Plugins** (2 hours) - Existing plugins use logging
4. **Documentation** (2 hours) - Dependency patterns guide

---

## Phase 3.1: Core Capability System (4 hours)

### Goal

Add plugin-to-plugin capability infrastructure to SDK Kit core.

### Tasks

#### 1. Update Plugin Interface (30 min)

**File**: `packages/core/src/types/capability.types.ts`

Add new `Extensible` capability:

```typescript
/**
 * Capability for plugins to extend other plugins.
 *
 * Allows plugins to register methods that other plugins can use.
 * Creates a plugin-to-plugin API separate from user-facing APIs.
 */
export interface Extensible {
  /**
   * Register capabilities that other plugins can use.
   * 
   * Methods are added to Plugin.prototype, making them available
   * to all plugin instances as if they were built-in capabilities.
   * 
   * @param methods - Object containing methods to register
   * 
   * @example
   * ```typescript
   * plugin.hold({
   *   log(level: string, message: string, data?: any) {
   *     console.log(`[${this.namespace}] ${message}`, data);
   *   }
   * });
   * ```
   */
  hold(methods: Record<string, Function>): void;
  
  /**
   * Check if a capability has been registered.
   * 
   * Use this to validate dependencies before calling held methods.
   * Enables graceful degradation when optional capabilities missing.
   * 
   * @param name - Capability name to check
   * @returns True if capability registered
   * 
   * @example
   * ```typescript
   * if (!plugin.hasCapability('log')) {
   *   console.warn('Logging not available');
   * }
   * ```
   */
  hasCapability(name: string): boolean;
}
```

Update `Plugin` interface:

```typescript
export interface Plugin extends 
  Namespaced, 
  Emitter, 
  Defaulter, 
  Exposer, 
  Requirer,
  Extensible  // NEW
{}
```

#### 2. Implement Capability Registry (1 hour)

**File**: `packages/core/src/sdk.ts`

Add capability tracking to SDK class:

```typescript
export class SDK {
  // ... existing properties ...
  
  /**
   * Registry of capabilities held by plugins
   * @private
   */
  private capabilities: Map<string, Function> = new Map();
  
  use(pluginFn: PluginFunction): this {
    // ... existing code ...
    
    const plugin: Plugin = {
      // ... existing capabilities ...
      
      // NEW: hold() implementation
      hold: (methods: Record<string, Function>) => {
        for (const [name, fn] of Object.entries(methods)) {
          // Warn if capability already registered
          if (this.capabilities.has(name)) {
            console.warn(
              `[sdk-kit] Capability "${name}" already registered by another plugin. ` +
              `Plugin "${namespace.name}" is overwriting it.`
            );
          }
          
          // Bind to plugin instance (for access to this.namespace)
          const bound = fn.bind(plugin);
          
          // Register in map
          this.capabilities.set(name, bound);
          
          // Add to Plugin prototype
          (Plugin.prototype as any)[name] = bound;
        }
      },
      
      // NEW: hasCapability() implementation
      hasCapability: (name: string): boolean => {
        return this.capabilities.has(name);
      }
    };
    
    // Execute plugin
    pluginFn(plugin, this, this.configInstance);
    
    // ... rest of existing code ...
  }
}
```

#### 3. Write Unit Tests (1.5 hours)

**File**: `packages/core/src/sdk.test.ts`

Add test suite for capabilities:

```typescript
describe('Plugin Extensibility', () => {
  describe('hold()', () => {
    it('should register capabilities on Plugin prototype', () => {
      const sdk = new SDK();
      
      sdk.use((plugin) => {
        plugin.ns('test');
        plugin.hold({
          testMethod() { return 'test'; }
        });
      });
      
      // Check capability registered
      expect(sdk.use((plugin) => {
        expect(typeof plugin.testMethod).toBe('function');
      }));
    });
    
    it('should bind held methods to plugin instance', () => {
      const sdk = new SDK();
      
      sdk.use((plugin) => {
        plugin.ns('logger');
        plugin.hold({
          log() { return this.namespace; }
        });
      });
      
      sdk.use((plugin) => {
        plugin.ns('consumer');
        expect(plugin.log()).toBe('consumer'); // Uses consumer's namespace
      });
    });
    
    it('should warn when capability conflicts', () => {
      const sdk = new SDK();
      const warnSpy = vi.spyOn(console, 'warn');
      
      sdk.use((plugin) => {
        plugin.ns('first');
        plugin.hold({ duplicate() {} });
      });
      
      sdk.use((plugin) => {
        plugin.ns('second');
        plugin.hold({ duplicate() {} }); // Conflict
      });
      
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Capability "duplicate" already registered')
      );
    });
  });
  
  describe('hasCapability()', () => {
    it('should return true for registered capabilities', () => {
      const sdk = new SDK();
      
      sdk.use((plugin) => {
        plugin.hold({ exists() {} });
      });
      
      sdk.use((plugin) => {
        expect(plugin.hasCapability('exists')).toBe(true);
      });
    });
    
    it('should return false for unregistered capabilities', () => {
      const sdk = new SDK();
      
      sdk.use((plugin) => {
        expect(plugin.hasCapability('missing')).toBe(false);
      });
    });
    
    it('should work before and after capability registration', () => {
      const sdk = new SDK();
      
      sdk.use((plugin) => {
        expect(plugin.hasCapability('log')).toBe(false);
      });
      
      sdk.use((plugin) => {
        plugin.hold({ log() {} });
      });
      
      sdk.use((plugin) => {
        expect(plugin.hasCapability('log')).toBe(true);
      });
    });
  });
  
  describe('Load order', () => {
    it('should require capability to be registered before use', () => {
      const sdk = new SDK();
      
      // Consumer loads first (capability not available)
      sdk.use((plugin) => {
        plugin.ns('consumer');
        expect(plugin.hasCapability('log')).toBe(false);
        expect(typeof plugin.log).toBe('undefined');
      });
      
      // Provider loads after
      sdk.use((plugin) => {
        plugin.ns('logger');
        plugin.hold({ log() {} });
      });
    });
  });
});
```

#### 4. Update TypeScript Types (1 hour)

**File**: `packages/core/src/types/plugin.types.ts`

Add JSDoc and examples:

```typescript
/**
 * Plugin function signature with capability injection.
 *
 * Plugins can now:
 * - Use standard capabilities (ns, defaults, expose, emit, on)
 * - Use held capabilities from other plugins (log, validate, etc.)
 * - Provide capabilities to other plugins (hold)
 * - Check capability availability (hasCapability)
 */
export type PluginFunction = (
  plugin: Plugin,
  instance: SDK,
  config: Config
) => void;
```

---

## Phase 3.2: Logging Plugin (2 hours)

### Goal

Create reference logging plugin demonstrating `hold()` pattern.

### Tasks

#### 1. Create Logging Plugin (1 hour)

**File**: `packages/plugins/src/logging/logging.ts`

```typescript
import type { PluginFunction } from '@prosdevlab/sdk-kit';

export interface LoggingConfig {
  logging?: {
    enabled?: boolean;
    console?: boolean;
    level?: 'debug' | 'info' | 'warn' | 'error';
  };
}

/**
 * Logging Plugin
 * 
 * Provides structured logging to other plugins via hold().
 * Plugins can call plugin.log() to emit logs.
 * 
 * @example
 * ```typescript
 * const sdk = new SDK({ logging: { enabled: true, console: true } });
 * sdk.use(loggingPlugin);
 * 
 * // Other plugins use it
 * sdk.use((plugin) => {
 *   plugin.log('info', 'Plugin initialized');
 * });
 * ```
 */
export const loggingPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('logging');
  
  plugin.defaults({
    logging: {
      enabled: true,
      console: true,
      level: 'info',
    }
  });
  
  // Levels priority
  const levels = { debug: 0, info: 1, warn: 2, error: 3 };
  const minLevel = levels[config.get('logging.level') || 'info'];
  
  // Provide logging to other plugins
  plugin.hold({
    /**
     * Log a message from a plugin.
     * Automatically includes the calling plugin's namespace.
     */
    log(level: string, message: string, data?: any) {
      if (!config.get('logging.enabled')) return;
      
      // Filter by level
      if (levels[level] < minLevel) return;
      
      const namespace = this.namespace || 'sdk';
      const timestamp = new Date().toISOString();
      
      // Console output
      if (config.get('logging.console')) {
        console.log(`[${namespace}] ${message}`, data || '');
      }
      
      // Emit event for external listeners
      plugin.emit('log:entry', {
        timestamp,
        level,
        message,
        data,
        namespace,
      });
    }
  });
  
  // Also expose to instance (optional - for user-facing logging)
  plugin.expose({
    log(level: string, message: string, data?: any) {
      plugin.log(level, message, data);
    }
  });
};
```

#### 2. Write Tests (30 min)

**File**: `packages/plugins/src/logging/logging.test.ts`

Test logging behavior, config options, events.

#### 3. Write README (30 min)

**File**: `packages/plugins/src/logging/README.md`

Document usage, configuration, examples.

---

## Phase 3.3: Update Existing Plugins (2 hours)

### Goal

Update storage, transport, queue plugins to use logging.

### Tasks

#### 1. Update Storage Plugin (30 min)

**File**: `packages/plugins/src/storage/storage.ts`

Add logging to operations:

```typescript
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');
  
  // Check for logging
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging plugin not loaded - logs disabled');
  }
  
  plugin.log?.('info', 'Storage initialized');
  
  plugin.expose({
    storage: {
      set(key: string, value: any, options?: StorageOptions) {
        plugin.log?.('debug', 'Storage set', { key, backend: options?.backend });
        // ... existing implementation ...
      },
      
      get(key: string, options?: StorageOptions): any {
        plugin.log?.('debug', 'Storage get', { key, backend: options?.backend });
        // ... existing implementation ...
      }
    }
  });
};
```

#### 2. Update Transport Plugin (30 min)

Add logging to HTTP requests/responses.

#### 3. Update Queue Plugin (30 min)

Add logging to enqueue/dequeue/flush operations.

#### 4. Update Tests (30 min)

Ensure tests still pass, add tests for logging integration.

---

## Phase 3.4: Documentation (2 hours)

### Goal

Document dependency patterns and best practices.

### Tasks

#### 1. Plugin Dependencies Guide (1 hour)

**File**: `docs/plugin-dependencies.md`

- Explain `hold()` and `hasCapability()`
- Load order requirements
- Optional vs required dependencies
- TypeScript augmentation
- Common patterns (logging, validation, middleware)

#### 2. Update Plugin Development Guide (30 min)

**File**: `PLUGINS.md`

Add section on plugin dependencies.

#### 3. Update API Documentation (30 min)

Document new `Plugin` capabilities in API reference.

---

## Testing Strategy

### Unit Tests

- Capability registration and conflicts
- `hasCapability()` checks
- Load order scenarios
- Namespace binding in held methods

### Integration Tests

- Logging plugin + storage plugin
- Multiple plugins using same capability
- Plugin without dependency handling

### E2E Tests

- Browser environment
- User SDK with multiple plugins
- Verify logs appear in console

---

## Rollout Plan

### Week 1: Core + Logging

1. Implement core capability system
2. Write tests for core
3. Create logging plugin
4. Document basic usage

### Week 2: Update Plugins + Docs

1. Update storage plugin
2. Update transport plugin
3. Update queue plugin
4. Write comprehensive docs
5. Add examples

---

## Success Criteria

- [ ] Core capability system implemented and tested
- [ ] Logging plugin works with storage/transport/queue plugins
- [ ] No breaking changes to existing Phase 1/2 functionality
- [ ] Documentation complete with examples
- [ ] >90% test coverage
- [ ] TypeScript autocomplete works for held capabilities
- [ ] Load order errors are clear

---

## Related

- [Phase 3 Spec](./spec.md)
- [Phase 3 Tasks](./tasks.md)
