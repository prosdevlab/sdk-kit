# Phase 3: Plugin Extensibility - Task Breakdown

**Status:** Planning  
**Total Estimated Time:** 10 hours

---

## Task Overview

| Task | Description | Est. Time | Dependencies |
|------|-------------|-----------|--------------|
| 3.1 | Update Plugin Interface | 30 min | None |
| 3.2 | Implement Capability Registry | 1 hour | 3.1 |
| 3.3 | Write Core Unit Tests | 1.5 hours | 3.2 |
| 3.4 | Update TypeScript Types | 1 hour | 3.2 |
| 3.5 | Create Logging Plugin | 1 hour | 3.2 |
| 3.6 | Write Logging Tests | 30 min | 3.5 |
| 3.7 | Write Logging README | 30 min | 3.5 |
| 3.8 | Update Storage Plugin | 30 min | 3.5 |
| 3.9 | Update Transport Plugin | 30 min | 3.5 |
| 3.10 | Update Queue Plugin | 30 min | 3.5 |
| 3.11 | Update Plugin Tests | 30 min | 3.8-3.10 |
| 3.12 | Write Plugin Dependencies Guide | 1 hour | 3.11 |
| 3.13 | Update Plugin Dev Guide | 30 min | 3.12 |
| 3.14 | Update API Docs | 30 min | 3.12 |

---

## 3.1: Update Plugin Interface

**Goal:** Add `Extensible` capability interface

**Time:** 30 minutes

**File:** `packages/core/src/types/capability.types.ts`

**Tasks:**
- [ ] Define `Extensible` interface with `hold()` and `hasCapability()`
- [ ] Add JSDoc comments with examples
- [ ] Update `Plugin` interface to extend `Extensible`
- [ ] Export new interface

**Acceptance Criteria:**
- TypeScript compiles without errors
- `Plugin` interface includes `hold()` and `hasCapability()`
- JSDoc includes usage examples

---

## 3.2: Implement Capability Registry

**Goal:** Add capability tracking to SDK core

**Time:** 1 hour

**File:** `packages/core/src/sdk.ts`

**Tasks:**
- [ ] Add `capabilities: Map<string, Function>` private property
- [ ] Implement `hold()` method in plugin object
  - [ ] Iterate over methods
  - [ ] Warn on conflicts
  - [ ] Bind to plugin instance
  - [ ] Add to registry and prototype
- [ ] Implement `hasCapability()` method
- [ ] Test manually with simple plugin

**Acceptance Criteria:**
- `hold()` registers capabilities on Plugin prototype
- `hasCapability()` returns correct boolean
- Warnings appear for capability conflicts
- Held methods can access `this.namespace`

**Code Snippet:**
```typescript
private capabilities: Map<string, Function> = new Map();

use(pluginFn: PluginFunction): this {
  const plugin: Plugin = {
    // ... existing capabilities ...
    
    hold: (methods: Record<string, Function>) => {
      for (const [name, fn] of Object.entries(methods)) {
        if (this.capabilities.has(name)) {
          console.warn(`Capability "${name}" already registered`);
        }
        const bound = fn.bind(plugin);
        this.capabilities.set(name, bound);
        (Plugin.prototype as any)[name] = bound;
      }
    },
    
    hasCapability: (name: string): boolean => {
      return this.capabilities.has(name);
    }
  };
  
  pluginFn(plugin, this, this.configInstance);
  return this;
}
```

---

## 3.3: Write Core Unit Tests

**Goal:** Test capability system thoroughly

**Time:** 1.5 hours

**File:** `packages/core/src/sdk.test.ts`

**Tasks:**
- [ ] Test `hold()` registers capabilities
- [ ] Test held methods access correct namespace
- [ ] Test capability conflicts warn correctly
- [ ] Test `hasCapability()` returns true/false correctly
- [ ] Test load order scenarios (provider before/after consumer)
- [ ] Test multiple plugins using same capability
- [ ] Test held methods with different arguments
- [ ] Achieve >90% coverage for new code

**Acceptance Criteria:**
- All tests pass
- Coverage >90% for capability system
- Edge cases covered (conflicts, load order, missing capabilities)

**Test Cases:**
```typescript
describe('Plugin Extensibility', () => {
  describe('hold()', () => {
    it('should register capabilities on Plugin prototype');
    it('should bind held methods to plugin instance');
    it('should warn when capability conflicts');
    it('should allow multiple methods in one hold() call');
  });
  
  describe('hasCapability()', () => {
    it('should return true for registered capabilities');
    it('should return false for unregistered capabilities');
    it('should work before and after registration');
  });
  
  describe('Load order', () => {
    it('should require capability to be registered before use');
    it('should allow checking before use for graceful degradation');
  });
});
```

---

## 3.4: Update TypeScript Types

**Goal:** Improve type definitions and JSDoc

**Time:** 1 hour

**Files:**
- `packages/core/src/types/plugin.types.ts`
- `packages/core/src/types/capability.types.ts`

**Tasks:**
- [ ] Add comprehensive JSDoc for `hold()` and `hasCapability()`
- [ ] Update `PluginFunction` JSDoc to mention extensibility
- [ ] Create example types for held capabilities
- [ ] Document load order requirements in JSDoc
- [ ] Add `@example` tags with code snippets

**Acceptance Criteria:**
- JSDoc complete for all new APIs
- Examples are copy-pastable
- TypeScript hover shows helpful info
- Load order requirements documented

---

## 3.5: Create Logging Plugin

**Goal:** Build reference logging plugin using `hold()`

**Time:** 1 hour

**File:** `packages/plugins/src/logging/logging.ts`

**Tasks:**
- [ ] Create logging plugin file
- [ ] Implement `hold({ log() {} })` with levels (debug/info/warn/error)
- [ ] Add config support (enabled, console, level)
- [ ] Access `this.namespace` in log function
- [ ] Emit `log:entry` events
- [ ] Optionally expose to instance via `expose()`
- [ ] Add TypeScript types for config

**Acceptance Criteria:**
- Plugin can be registered: `sdk.use(loggingPlugin)`
- Other plugins can call `plugin.log('info', 'message', data)`
- Logs include namespace automatically
- Config options work (enabled, level filtering)
- Events are emitted

**Code Structure:**
```typescript
export const loggingPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('logging');
  
  plugin.defaults({
    logging: { enabled: true, console: true, level: 'info' }
  });
  
  plugin.hold({
    log(level: string, message: string, data?: any) {
      // Filter by level
      // Access this.namespace
      // Console output
      // Emit event
    }
  });
};
```

---

## 3.6: Write Logging Tests

**Goal:** Test logging plugin behavior

**Time:** 30 minutes

**File:** `packages/plugins/src/logging/logging.test.ts`

**Tasks:**
- [ ] Test log output with different levels
- [ ] Test config options (enabled, console, level filtering)
- [ ] Test namespace injection
- [ ] Test event emission
- [ ] Test other plugins can use `plugin.log()`
- [ ] Mock console.log to verify output

**Acceptance Criteria:**
- All tests pass
- Coverage >90%
- Config changes affect behavior correctly

---

## 3.7: Write Logging README

**Goal:** Document logging plugin usage

**Time:** 30 minutes

**File:** `packages/plugins/src/logging/README.md`

**Tasks:**
- [ ] Write overview (what logging plugin does)
- [ ] Document configuration options
- [ ] Show usage example (load logging, use in other plugin)
- [ ] Explain load order requirement
- [ ] Document event emission
- [ ] Add TypeScript usage example

**Acceptance Criteria:**
- README has working code examples
- Configuration table complete
- Load order emphasized

---

## 3.8: Update Storage Plugin

**Goal:** Add logging to storage operations

**Time:** 30 minutes

**File:** `packages/plugins/src/storage/storage.ts`

**Tasks:**
- [ ] Add `hasCapability('log')` check at init
- [ ] Warn if logging not available
- [ ] Add `plugin.log?.()` to `set()` operation
- [ ] Add `plugin.log?.()` to `get()` operation
- [ ] Add `plugin.log?.()` to `remove()` operation
- [ ] Add `plugin.log?.()` to `clear()` operation
- [ ] Update README to mention logging dependency

**Acceptance Criteria:**
- Storage logs operations when logging available
- No errors when logging not available
- Logs include key names (but not values for privacy)

---

## 3.9: Update Transport Plugin

**Goal:** Add logging to HTTP operations

**Time:** 30 minutes

**File:** `packages/plugins/src/transport/transport.ts`

**Tasks:**
- [ ] Add `hasCapability('log')` check
- [ ] Log request start (method, URL)
- [ ] Log request completion (status, duration)
- [ ] Log request errors
- [ ] Update README

**Acceptance Criteria:**
- Transport logs HTTP requests/responses
- Timing information included
- Errors logged at appropriate level

---

## 3.10: Update Queue Plugin

**Goal:** Add logging to queue operations

**Time:** 30 minutes

**File:** `packages/plugins/src/queue/queue.ts`

**Tasks:**
- [ ] Add `hasCapability('log')` check
- [ ] Log enqueue operations
- [ ] Log dequeue/flush operations
- [ ] Log queue size periodically
- [ ] Update README

**Acceptance Criteria:**
- Queue logs operations
- Queue size visible in logs

---

## 3.11: Update Plugin Tests

**Goal:** Ensure updated plugins still work

**Time:** 30 minutes

**Files:**
- `packages/plugins/src/storage/storage.test.ts`
- `packages/plugins/src/transport/transport.test.ts`
- `packages/plugins/src/queue/queue.test.ts`

**Tasks:**
- [ ] Update existing tests to load logging plugin
- [ ] Add tests for logging integration
- [ ] Verify plugins work without logging (graceful degradation)
- [ ] Check all tests pass

**Acceptance Criteria:**
- All plugin tests pass
- Coverage maintained or improved
- Logging integration tested

---

## 3.12: Write Plugin Dependencies Guide

**Goal:** Comprehensive guide for plugin dependencies

**Time:** 1 hour

**File:** `docs/plugin-dependencies.md`

**Tasks:**
- [ ] Explain `hold()` concept and purpose
- [ ] Show how to provide capabilities
- [ ] Show how to consume capabilities
- [ ] Document `hasCapability()` usage
- [ ] Explain load order requirements
- [ ] Show optional vs required dependencies
- [ ] Add TypeScript augmentation examples
- [ ] Include common patterns (logging, validation, middleware)

**Sections:**
1. Overview of plugin-to-plugin capabilities
2. Providing capabilities with `hold()`
3. Consuming capabilities
4. Checking dependencies with `hasCapability()`
5. Load order best practices
6. Common patterns
7. TypeScript support
8. Troubleshooting

**Acceptance Criteria:**
- Guide is complete and clear
- All code examples work
- Load order explained clearly

---

## 3.13: Update Plugin Dev Guide

**Goal:** Add dependencies section to plugin guide

**Time:** 30 minutes

**File:** `PLUGINS.md` or `docs/plugin-development.md`

**Tasks:**
- [ ] Add "Plugin Dependencies" section
- [ ] Link to detailed dependencies guide
- [ ] Show basic example
- [ ] Update plugin template with dependency check

**Acceptance Criteria:**
- Plugin guide mentions dependencies
- Links to detailed guide
- Template updated

---

## 3.14: Update API Docs

**Goal:** Document new Plugin capabilities

**Time:** 30 minutes

**Files:**
- API reference docs
- README examples

**Tasks:**
- [ ] Add `hold()` to Plugin API docs
- [ ] Add `hasCapability()` to Plugin API docs
- [ ] Update README examples to show logging
- [ ] Add to CHANGELOG

**Acceptance Criteria:**
- API docs complete
- README shows example of plugin using logging
- CHANGELOG updated

---

## Testing Checklist

**Unit Tests:**
- [ ] Capability registration and conflicts
- [ ] `hasCapability()` checks
- [ ] Load order scenarios
- [ ] Namespace binding in held methods
- [ ] Logging plugin behavior
- [ ] Plugin integration with logging

**Integration Tests:**
- [ ] Logging + storage plugin together
- [ ] Multiple plugins using same capability
- [ ] Plugin without dependency handling gracefully

**Manual Testing:**
- [ ] Create example SDK with logging + storage
- [ ] Verify logs appear in console
- [ ] Test with/without logging plugin
- [ ] Test load order errors

---

## Documentation Checklist

- [ ] `hold()` API documented
- [ ] `hasCapability()` API documented
- [ ] Logging plugin README complete
- [ ] Plugin dependencies guide complete
- [ ] Plugin development guide updated
- [ ] API reference updated
- [ ] CHANGELOG entry added
- [ ] Migration guide (if needed)

---

## Success Metrics

**Technical:**
- [ ] All tests pass
- [ ] Coverage >90% for new code
- [ ] TypeScript compiles with no errors
- [ ] No breaking changes to Phase 1/2 APIs

**Functional:**
- [ ] Storage plugin logs operations
- [ ] Transport plugin logs requests
- [ ] Queue plugin logs operations
- [ ] Logging is optional (graceful degradation)

**Developer Experience:**
- [ ] Clear error messages for missing dependencies
- [ ] Documentation is complete and clear
- [ ] Examples are copy-pastable
- [ ] Load order requirements obvious

---

## Post-Implementation

**Community:**
- [ ] Publish blog post about plugin extensibility
- [ ] Create example in `examples/` directory
- [ ] Update migration guide for existing users

**Future Enhancements:**
- Consider declarative dependencies (Phase 4)
- Consider automatic dependency ordering
- Consider TypeScript plugin for better types
- Consider plugin marketplace/registry

---

## Related

- [Phase 3 Spec](./spec.md)
- [Phase 3 Plan](./plan.md)
