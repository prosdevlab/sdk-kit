# Phase 3: Key Decisions & Rationale

**Status:** Approved  
**Date:** 2026-01-23  
**Related:** [PRD](./prd.md), [Technical Spec](./spec.md)

---

## Overview

This document captures key architectural and product decisions for Phase 3 Plugin Extensibility, including the rationale, alternatives considered, and future evolution paths.

---

## Decision 1: Visual Dependency Graphs

**Question**: Should we add visual dependency graphs to help with load order debugging?

**Decision**: ✅ Defer to Phase 4+, but design Phase 3 API to enable it.

### Rationale

**Why defer**:
- Phase 3 focuses on core capability system working correctly
- Visual tooling is valuable but not blocking for MVP
- Premature investment in tooling before patterns proven in production

**Why design for it**:
- `hasCapability()` calls are statically analyzable
- Plugin READMEs will document dependencies (structured format)
- Future MCP/Skills can parse code and generate graphs automatically

### Phase 3 Actions

- Document dependencies in consistent format (template in README)
- Use `hasCapability()` for all dependency checks (parseable)
- Emit events when capabilities registered (for runtime analysis)

### Future Phase 4+ Approach

**Static Analysis Tool**:
```bash
$ sdk-kit analyze --graph
```

**MCP Tool**:
```typescript
{
  "name": "analyze-sdk-dependencies",
  "description": "Generate dependency graph from SDK Kit plugins"
}
```

**Output**: Visual graph showing plugin load order and dependencies

---

## Decision 2: Capability Versioning

**Question**: How do we version capabilities? What if `log()` signature changes?

**Decision**: ✅ Convention-based approach, no formal versioning in Phase 3.

### Approach

#### Breaking Changes → New Capability Name

```typescript
// OLD (v1)
plugin.hold({
  log(level: string, message: string) { }
});

// NEW (v2) - Different signature, different name
plugin.hold({
  logStructured(entry: LogEntry) { }
});

// Both can coexist during migration
```

#### Additive Changes → Optional Parameters

```typescript
// Phase 3
plugin.hold({
  log(level: string, message: string, data?: any) { }
});

// Phase 4 - Add optional param (backward compatible)
plugin.hold({
  log(level: string, message: string, data?: any, context?: any) { }
  //                                              ^^^^^^^^^^^^^^^^ New
});
```

#### Deprecation Warnings

```typescript
plugin.hold({
  oldMethod() {
    console.warn('[deprecated] oldMethod is deprecated, use newMethod instead');
    // Still works, but warns
  }
});
```

### Rationale

**Why no formal versioning**:
- Adds complexity to Phase 3 (version negotiation, compatibility checks)
- Unclear what the versioning scheme should be (semver? breaking/non-breaking?)
- Can add later if needed based on real-world pain

**Why conventions work**:
- Simple and clear (rename = breaking, optional param = safe)
- Plugin authors already understand this from npm/semver
- Document in CHANGELOG per plugin

### Future Consideration

If versioning becomes critical:
- Add plugin-level versioning: `plugin.version = '2.0.0'`
- Capability metadata: `plugin.hold({ log: { fn: ..., version: '1.0.0' } })`
- Compatibility checks at registration time

---

## Decision 3: CLI Tool for Dependency Analysis

**Question**: Should we provide a CLI tool for analyzing plugin dependencies?

**Decision**: ✅ Not in Phase 3, but document the pattern to enable future tooling.

### Phase 3: Manual Documentation

**Plugin README Template**:
```markdown
## Dependencies

### Required
- `logging` - For structured debug output

### Optional
- `metrics` - For performance tracking (gracefully degrades if missing)

### Provides
- `storage` - Storage abstraction for other plugins
```

**Runtime Checks**:
```typescript
// Required dependency
if (!plugin.hasCapability('log')) {
  throw new Error('Storage plugin requires logging plugin');
}

// Optional dependency
if (plugin.hasCapability('metrics')) {
  plugin.metrics('counter', 'storage.initialized', 1);
}
```

### Future Phase 4+: Static Analysis Tool

**What it could do**:
- Parse TypeScript/JavaScript files for `hasCapability()` calls
- Extract plugin metadata from README or code comments
- Generate dependency graph (text or visual)
- Validate load order in user's SDK setup
- Suggest optimal plugin ordering

**Example CLI**:
```bash
$ sdk-kit analyze src/my-sdk.ts

✓ Dependency graph valid
✓ Load order correct

Plugins loaded:
  1. loggingPlugin (provides: log)
  2. storagePlugin (requires: log)
  3. queuePlugin (requires: storage, log)

Suggestions:
  • transportPlugin requires queuePlugin but it's not loaded
```

**Example MCP Tool**:
```typescript
{
  "name": "validate-sdk-load-order",
  "description": "Validate SDK Kit plugin load order",
  "inputSchema": {
    "type": "object",
    "properties": {
      "sdkPath": { "type": "string" }
    }
  }
}
```

### Rationale

**Why not in Phase 3**:
- Core capability system must work first
- Unclear what the ideal tool UX is (CLI? IDE extension? MCP?)
- Can validate approach with manual docs first

**Why design enables it**:
- `hasCapability()` is greppable/parseable
- Consistent README format provides structured data
- TypeScript types provide static analysis hooks

**Immediate value**: Phase 3 API supports tooling without any changes

---

## Decision 4: Declarative Dependencies Upgrade Path

**Question**: What's the upgrade path if we add declarative dependencies later?

**Decision**: ✅ Design Phase 3 API to be forward-compatible with declarative approach.

### Current Phase 3: Imperative Only

```typescript
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');
  
  // Imperative dependency check
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available');
  }
  
  plugin.log?.('info', 'Storage initialized');
  
  // ... plugin implementation
};
```

### Future Phase 4+: Optional Declarative Metadata

```typescript
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  // Imperative checks still work (backward compatible)
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available');
  }
  
  plugin.log?.('info', 'Storage initialized');
};

// NEW: Optional metadata for tooling (additive, not breaking)
storagePlugin.metadata = {
  name: 'storage',
  version: '1.0.0',
  requires: ['logging'],        // Hard dependencies
  optional: ['metrics'],         // Soft dependencies
  provides: ['storage'],         // What this plugin provides
  conflicts: ['old-storage'],    // Mutual exclusions
};
```

### Migration Path

**Phase 3** (Now):
- Only imperative checks via `hasCapability()`
- Manual documentation in README
- Runtime warnings for missing dependencies

**Phase 4** (Future):
- Add optional `metadata` property to plugin functions
- Additive change - doesn't break existing plugins
- Tooling can start consuming metadata

**Phase 5** (Later):
- SDK validates metadata at registration time
- Automatic load order suggestions
- Build-time dependency checking

**Forever** (Backward Compatibility):
- Imperative checks continue working
- Plugins without metadata continue working
- No forced migration required

### Example: Both Approaches Work

```typescript
// Old plugin (Phase 3 style) - Still works in Phase 5
export const oldPlugin: PluginFunction = (plugin, instance, config) => {
  if (!plugin.hasCapability('log')) throw new Error('Need logging');
  plugin.log('info', 'Old plugin works!');
};

// New plugin (Phase 4+ style) - Metadata + imperative
export const newPlugin: PluginFunction = (plugin, instance, config) => {
  // Still do runtime check (defense in depth)
  if (!plugin.hasCapability('log')) throw new Error('Need logging');
  plugin.log('info', 'New plugin with metadata!');
};

newPlugin.metadata = {
  requires: ['logging'],
  provides: ['new-feature']
};
```

### Rationale

**Why defer declarative**:
- Adds complexity before we know what metadata is needed
- Risk of over-engineering before real usage patterns emerge
- Can add incrementally based on user feedback

**Why design for it**:
- Prevents painting ourselves into a corner
- Allows natural evolution without breaking changes
- Metadata can enhance imperative checks, not replace them

**Key principle**: Phase 3 doesn't block Phase 4. Additive only.

---

## Decision 5: Architecture Pattern (Prototype Extension)

**Question**: How should plugins extend other plugins?

**Decision**: ✅ Dynamic prototype extension via `hold()`.

### Alternatives Considered

#### Option A: Service Locator Pattern
```typescript
const logger = instance.getPlugin('logging');
logger.log('info', 'message');
```

**Pros**: Explicit dependencies  
**Cons**: Verbose, need null checks everywhere

#### Option B: Dependency Injection at Registration
```typescript
sdk.use(storagePlugin, {
  dependencies: { logger: loggingPlugin }
});
```

**Pros**: Explicit wiring, type-safe  
**Cons**: Complex registration, breaks method chaining

#### Option C: Events Only
```typescript
instance.emit('log', { level: 'info', message: 'text' });
```

**Pros**: Zero coupling  
**Cons**: Can't handle synchronous utilities, verbose

#### Option D: Prototype Extension (CHOSEN)
```typescript
plugin.hold({ log() { } });
plugin.log('info', 'message'); // Available to all plugins
```

**Pros**: Clean syntax, proven pattern, powerful  
**Cons**: Load order matters, prototype pollution risk

### Why Prototype Extension Won

1. **Proven in production** - Similar pattern in Babel, Webpack, Express
2. **Clean syntax** - `plugin.log()` vs `instance.getPlugin('logger').log()`
3. **Powerful composition** - Enables middleware patterns (consent wrapping)
4. **TypeScript-friendly** - Module augmentation is standard pattern

**Mitigations for cons**:
- `hasCapability()` for load order checks
- Warnings on capability conflicts
- Clear documentation of dependencies

---

## Summary

All decisions prioritize:
1. **Simple Phase 3** - Core capability system without over-engineering
2. **Future-compatible** - Design enables evolution without breaking changes
3. **User choice** - No lock-in, conventions over enforcement
4. **Pragmatic** - Solve real problems (logging duplication) without premature tooling

**Next review**: After 3 months of Phase 3 usage, revisit tooling and declarative metadata based on feedback.
