# Phase 3: Plugin Extensibility

Enable plugins to extend other plugins through explicit capability sharing.

---

## Overview

**Problem**: Plugin developers duplicate utility code (logging, validation, metrics) because plugins can only expose APIs to users, not to other plugins.

**Solution**: Add `plugin.hold()` for plugin-to-plugin capabilities and `plugin.hasCapability()` for dependency checking.

**Impact**: DRY principle enforced, middleware patterns enabled, complex plugin compositions possible.

---

## Quick Example

```typescript
// Logging plugin provides capability
function loggingPlugin(plugin, instance, config) {
  plugin.ns('logging');
  plugin.hold({
    log(level, message, data) {
      console.log(`[${this.namespace}] ${message}`, data);
    }
  });
}

// Storage plugin consumes capability
function storagePlugin(plugin, instance, config) {
  plugin.ns('storage');
  
  if (!plugin.hasCapability('log')) {
    console.warn('Logging not available');
  }
  
  plugin.log?.('info', 'Storage initialized'); // Shared utility!
}
```

---

## Documentation

### Start Here
- **[prd.md](./prd.md)** - Problem, user stories, goals, scope (lightweight, 5 min read)

### Implementation
- **[spec.md](./spec.md)** - Technical specification with architecture and examples
- **[plan.md](./plan.md)** - Step-by-step implementation guide with code snippets
- **[tasks.md](./tasks.md)** - Granular task breakdown with estimates and acceptance criteria

### Context
- **[decisions.md](./decisions.md)** - Design decisions, rationale, and evolution paths
- **[risks.md](./risks.md)** - Risk register with mitigation strategies

---

## Key Concepts

**Two API Surfaces:**
1. **User-facing** (`expose()`) - Methods available on SDK instance
   - Users call: `sdk.track()`, `sdk.storage.get()`
2. **Plugin-facing** (`hold()`) - Methods available to other plugins
   - Plugins call: `plugin.log()`, `plugin.validate()`

**Capability Patterns:**
- **Cross-cutting utilities** - Logging, validation, metrics (one provides, many consume)
- **Infrastructure plugins** - Storage, HTTP client (foundation for feature plugins)
- **Middleware patterns** - Consent wrapping, rate limiting (intercept/modify behavior)

---

## Timeline

**Estimated**: ~10 hours (1-2 days)

1. **Core System** (4h) - Add `hold()` and `hasCapability()` to SDK
2. **Logging Plugin** (2h) - Reference implementation
3. **Update Plugins** (2h) - Storage, transport, queue use logging
4. **Documentation** (2h) - Dependencies guide + API reference

---

## Status

**Phase**: Planning  
**Dependencies**: Phase 1 (complete), Phase 2 (in progress)  
**Next Steps**: Begin implementation per [plan.md](./plan.md)

---

## Related Phases

- [Phase 1: Core SDK](../phase-1-core-sdk/) - Foundation plugin system
- [Phase 2: Essential Plugins](../phase-2-essential-plugins/) - Storage, transport, queue implementations
