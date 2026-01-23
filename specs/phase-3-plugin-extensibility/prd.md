# PRD: Plugin Extensibility

**Status:** Planning  
**Target Release:** Phase 3  
**Estimated Effort:** ~10 hours

---

## Problem Statement

SDK developers building on SDK Kit are **duplicating utility code** across multiple plugins. Currently, plugins can only expose APIs to end users, not to other plugins.

**Real Pain Point:**
```typescript
// Every plugin reimplements logging
function storagePlugin(plugin, instance, config) {
  const log = (msg) => console.log(`[storage] ${msg}`); // ❌ Duplicated
  log('Storage initialized');
}

function queuePlugin(plugin, instance, config) {
  const log = (msg) => console.log(`[queue] ${msg}`);   // ❌ Duplicated
  log('Queue initialized');
}
```

**Impact**: Code duplication, inconsistent behavior, higher maintenance burden.

---

## User Stories

### As a Plugin Author
- **I want to** provide logging to all plugins **so that** I don't duplicate logging code in every plugin
- **I want to** check if a capability exists **so that** my plugin degrades gracefully when optional dependencies are missing
- **I want to** require a capability **so that** my plugin fails fast with clear errors when critical dependencies are missing

### As an SDK Builder
- **I want to** compose plugins that depend on each other **so that** I can build complex SDKs without code duplication
- **I want to** replace any plugin with my own implementation **so that** I'm not locked into specific implementations
- **I want to** understand plugin dependencies **so that** I can debug load order issues quickly

### As a Framework Developer
- **I want to** implement middleware patterns (consent, rate limiting) **so that** I can intercept and modify plugin behavior
- **I want to** type-safe plugin capabilities in TypeScript **so that** I get autocomplete and compile-time safety

---

## Solution

**Add plugin-to-plugin capabilities:**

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

// Storage plugin uses capability
function storagePlugin(plugin, instance, config) {
  plugin.ns('storage');
  
  if (!plugin.hasCapability('log')) {
    console.warn('Logging not available');
  }
  
  plugin.log?.('info', 'Storage initialized'); // ✅ Shared utility
}
```

**New APIs:**
- `plugin.hold({ methodName() {} })` - Provide capability to other plugins
- `plugin.hasCapability('methodName')` - Check if capability exists

---

## Goals & Success Criteria

### Primary Goals
1. Enable plugins to provide capabilities that other plugins can consume
2. Maintain explicit dependency checking to prevent runtime errors
3. Preserve "no lock-in" principle - users can replace any plugin

### Success Metrics
- ✅ Plugin developers can share utilities without code duplication
- ✅ Load order errors are caught early with clear error messages
- ✅ Storage, transport, and queue plugins successfully use shared logging
- ✅ TypeScript provides autocomplete for plugin capabilities

---

## Use Cases

### 1. Cross-Cutting Utilities
**Example**: Logging, validation, metrics  
**Pattern**: One plugin provides, many consume

### 2. Infrastructure Plugins
**Example**: HTTP client, storage abstraction  
**Pattern**: Foundation plugin used by feature plugins

### 3. Middleware Patterns
**Example**: Consent wrapping, rate limiting  
**Pattern**: One plugin wraps another plugin's methods

---

## Scope

### In Scope (Phase 3)
- Core capability system (`hold()`, `hasCapability()`)
- Logging plugin as reference implementation
- Update 3 existing plugins to use logging
- TypeScript support via module augmentation
- Documentation (dependencies guide, API reference)

### Out of Scope (Future Phases)
- Declarative dependency metadata
- Automatic dependency resolution/ordering
- Build-time load order validation
- Plugin marketplace or registry

---

## Key Design Decisions

**Architecture**: Dynamic prototype extension (proven pattern from Express, Babel, JSTag)  
**Versioning**: Convention-based (rename for breaking, optional params for additive)  
**Dependencies**: Imperative checks now, declarative metadata later (forward-compatible)  
**Tooling**: Manual docs now, static analysis tools later (API designed for it)

See [decisions.md](./decisions.md) for detailed rationale.

---

## Risks

| Risk | Mitigation |
|------|------------|
| **Load order confusion** | `hasCapability()` checks, clear docs, runtime warnings |
| **Prototype pollution** | Warn on conflicts, namespace conventions |
| **Hidden dependencies** | README template, explicit checks, graceful degradation |

See [risks.md](./risks.md) for detailed mitigation strategies.

---

## Implementation

**Timeline**: 1-2 days (10 hours)  
**Phases**:
1. Core system (4h) - Add `hold()` and `hasCapability()` to SDK
2. Logging plugin (2h) - Reference implementation
3. Update plugins (2h) - Storage, transport, queue use logging
4. Documentation (2h) - Dependencies guide + API reference

See [plan.md](./plan.md) and [tasks.md](./tasks.md) for implementation details.

---

## Launch Criteria

**Must Have:**
- [ ] All P0 requirements implemented
- [ ] Test coverage >90% for capability system
- [ ] Logging plugin working with 3+ plugins
- [ ] Documentation complete
- [ ] No breaking changes to Phase 1/2

**Success Indicators:**
- Plugin developers use `hold()` for shared utilities
- Load order support requests < 5% of total
- Community creates plugins building on official capabilities

---

**Related Docs:** [spec.md](./spec.md) · [plan.md](./plan.md) · [tasks.md](./tasks.md) · [decisions.md](./decisions.md) · [risks.md](./risks.md)
