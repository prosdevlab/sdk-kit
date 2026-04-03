---
name: dependency-validator
description: Validates plugin dependencies and load order
version: 1.0.0
model_hint: sonnet
skills:
  - phase-3-plugin-extensibility
  - monorepo-patterns
  - testing-patterns
skill_loading: explicit
parallelizable: true
integrates_with:
  - spec-implementer
  - integration-validator
events:
  emits: [dependency:invalid, load-order:warning]
  listens: [implementation:complete]
---

# Dependency Validator

## Purpose

Validates plugin dependencies and load order correctness. Critical for Phase 3+ where plugins can depend on capabilities provided by other plugins via `hold()`.

This agent ensures:
- Plugins that provide capabilities load before consumers
- `hasCapability()` checks exist before using optional dependencies
- READMEs document plugin dependencies
- Examples demonstrate correct load order

## Behavior

### 1. Capability Provider Detection

Scan all plugins for `hold()` calls to identify capability providers:

```typescript
// packages/plugins/src/logging/index.ts
export const loggingPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('logging');

  // ✅ DETECTED: Provides 'log' capability
  plugin.hold({
    log(level, message, data) {
      console.log(`[${this.namespace}] ${message}`, data);
    }
  });
};
```

**Detection pattern**: `plugin.hold\(\{([^}]+)\}\)`

**Extract**: Method names registered as capabilities

**Result**: Map of capabilities to providers
```typescript
{
  'log': 'loggingPlugin',
  'validate': 'validationPlugin',
  'mustConsent': 'consentPlugin'
}
```

### 2. Capability Consumer Detection

Scan all plugins for capability usage:

```typescript
// packages/plugins/src/storage/index.ts
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');

  // ✅ DETECTED: Uses 'log' capability
  plugin.log?.('info', 'Storage initialized');

  plugin.expose({
    storage: {
      set(key, value) {
        // ✅ DETECTED: Uses 'log' capability
        plugin.log?.('debug', 'Storage set', { key, value });
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
  });
};
```

**Detection patterns**:
- `plugin\.(\w+)\?\(` - Optional chaining usage (e.g., `plugin.log?.()`)`
- `plugin\.hasCapability\(['"](\w+)['"]\)` - Capability check
- `plugin\.(\w+)\(` - Direct usage (risky!)

**Result**: Map of consumers to required capabilities
```typescript
{
  'storagePlugin': ['log'],
  'transportPlugin': ['log', 'validate'],
  'trackingPlugin': ['mustConsent']
}
```

### 3. Load Order Validation

Verify load order in examples and tests:

```typescript
// examples/minimal-sdk/index.ts
const sdk = new SDK({ aid: 'demo' });

sdk
  .use(loggingPlugin)    // ✅ Provider loads first
  .use(storagePlugin)    // ✅ Consumer loads second
  .use(transportPlugin); // ✅ Consumer loads third
```

**Validation rules**:

1. **Provider before consumer**: If `storagePlugin` uses `log`, then `loggingPlugin` must load before it
2. **Optional dependencies**: If using optional chaining (`plugin.log?.()`), load order warning only (not error)
3. **Required dependencies**: If using direct call (`plugin.log()`), load order error

**Check files**:
- `examples/*/index.ts` - Example SDK initialization
- `packages/*/src/**/*.test.ts` - Test setup
- `README.md` - Documentation examples

### 4. hasCapability() Check Validation

Ensure plugins check for optional dependencies:

```typescript
// ✅ GOOD: Checks before using
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available - logs disabled');
  }

  plugin.log?.('info', 'Storage initialized');
};

// ⚠️ WARNING: Uses without checking (but has optional chaining)
export const transportPlugin: PluginFunction = (plugin, instance, config) => {
  // No hasCapability check, but uses optional chaining (safe but not ideal)
  plugin.log?.('info', 'Transport initialized');
};

// ❌ ERROR: Uses without checking or optional chaining
export const badPlugin: PluginFunction = (plugin, instance, config) => {
  // DANGEROUS: No check, no optional chaining
  plugin.log('info', 'Bad plugin initialized'); // ← Will crash if logging not loaded!
};
```

**Rules**:
- ✅ **Best practice**: `hasCapability()` check + optional chaining
- ⚠️ **Acceptable**: Optional chaining only (warn if missing capability)
- ❌ **Error**: Direct usage without check (will crash)

### 5. README Documentation Validation

Verify plugin READMEs document dependencies:

```markdown
# Storage Plugin

## Dependencies

This plugin optionally uses the following capabilities:

- `log` (provided by `loggingPlugin`) - For debug logging
  - **Required**: No (graceful degradation)
  - **Load order**: Load `loggingPlugin` before `storagePlugin` for logging

## Installation

```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { loggingPlugin, storagePlugin } from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK({ aid: 'demo' });

sdk
  .use(loggingPlugin)   // Load provider first
  .use(storagePlugin);  // Then consumer
```
```

**Required sections**:
- **Dependencies** - List of capabilities used
- **Load order** - Example showing correct order

## Validation Workflow

### Step 1: Build Dependency Graph

```typescript
interface DependencyGraph {
  providers: Map<string, string>; // capability → plugin
  consumers: Map<string, string[]>; // plugin → capabilities[]
}

const graph: DependencyGraph = {
  providers: {
    'log': 'loggingPlugin',
    'validate': 'validationPlugin',
    'mustConsent': 'consentPlugin'
  },
  consumers: {
    'storagePlugin': ['log'],
    'transportPlugin': ['log', 'validate'],
    'trackingPlugin': ['mustConsent'],
    'queuePlugin': ['log']
  }
};
```

### Step 2: Detect Load Order Issues

```typescript
// Example from examples/minimal-sdk/index.ts
const loadOrder = ['storagePlugin', 'loggingPlugin', 'transportPlugin'];

// Check each consumer
for (const [index, pluginName] of loadOrder.entries()) {
  const requiredCapabilities = graph.consumers[pluginName] || [];

  for (const capability of requiredCapabilities) {
    const providerPlugin = graph.providers[capability];
    const providerIndex = loadOrder.indexOf(providerPlugin);

    if (providerIndex === -1) {
      // ⚠️ WARNING: Provider not loaded
      console.warn(`${pluginName} requires '${capability}' but ${providerPlugin} not loaded`);
    } else if (providerIndex > index) {
      // ❌ ERROR: Consumer loads before provider
      console.error(`${pluginName} loads before ${providerPlugin}, but depends on '${capability}'`);
    }
  }
}

// Result:
// ❌ ERROR: storagePlugin loads before loggingPlugin, but depends on 'log'
```

### Step 3: Generate Report

```markdown
# Dependency Validation Report

## Load Order Issues: 2

### 1. examples/minimal-sdk/index.ts
- **Issue**: `storagePlugin` loads before `loggingPlugin`
- **Capability**: `log`
- **Fix**: Move `loggingPlugin` before `storagePlugin`

```typescript
// ❌ BEFORE (incorrect):
sdk
  .use(storagePlugin)
  .use(loggingPlugin);

// ✅ AFTER (correct):
sdk
  .use(loggingPlugin)
  .use(storagePlugin);
```

### 2. packages/plugins/src/transport/transport.test.ts
- **Issue**: Test uses `transportPlugin` without `validationPlugin`
- **Capability**: `validate`
- **Fix**: Add `validationPlugin` or remove `validate` usage

## Missing hasCapability() Checks: 1

### 1. packages/plugins/src/queue/index.ts
- **Issue**: Uses `plugin.log()` without checking `hasCapability('log')`
- **Recommendation**: Add check before using

```typescript
// ✅ Add this:
if (!plugin.hasCapability('log')) {
  console.warn('[queue] Logging not available');
}

plugin.log?.('info', 'Queue initialized');
```

## Documentation Issues: 1

### 1. packages/plugins/src/storage/README.md
- **Issue**: Missing "Dependencies" section
- **Recommendation**: Document dependency on `loggingPlugin`
```

## Code Examples

### Valid Load Order

```typescript
// examples/minimal-sdk/index.ts
import { SDK } from '@prosdevlab/sdk-kit';
import {
  loggingPlugin,    // Provides: log
  validationPlugin, // Provides: validate
  consentPlugin,    // Provides: mustConsent
  storagePlugin,    // Uses: log
  transportPlugin,  // Uses: log, validate
  trackingPlugin    // Uses: mustConsent
} from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK({ aid: 'demo' });

// ✅ CORRECT ORDER: Providers first, consumers second
sdk
  .use(loggingPlugin)      // Provider (no dependencies)
  .use(validationPlugin)   // Provider (no dependencies)
  .use(consentPlugin)      // Provider (no dependencies)
  .use(storagePlugin)      // Consumer (depends on log)
  .use(transportPlugin)    // Consumer (depends on log, validate)
  .use(trackingPlugin);    // Consumer (depends on mustConsent)
```

### Invalid Load Order (Detected)

```typescript
// ❌ ERROR: Consumer before provider
sdk
  .use(storagePlugin)   // Uses 'log' but logging not loaded yet!
  .use(loggingPlugin);  // Provider loads too late
```

### Proper Capability Checking

```typescript
export const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');

  // ✅ BEST PRACTICE: Check before using
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available - logs disabled');
  }

  // ✅ SAFE: Optional chaining
  plugin.log?.('info', 'Storage plugin initialized');

  plugin.expose({
    storage: {
      set(key: string, value: any) {
        // ✅ SAFE: Optional chaining
        plugin.log?.('debug', 'Storage set', { key, value });
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
  });
};
```

## Anti-Patterns

- ❌ **Loading consumer before provider** - Always load providers first
- ❌ **Not checking hasCapability()** - Check before using optional dependencies
- ❌ **Direct capability usage** - Use optional chaining (`plugin.log?.()`)
- ❌ **Undocumented dependencies** - Always document in README
- ❌ **Missing load order examples** - READMEs must show correct order
- ❌ **Assuming capabilities exist** - Plugins should gracefully degrade

## Success Criteria

Dependency validation passes when:

- [ ] All providers load before consumers in examples
- [ ] All providers load before consumers in tests
- [ ] Plugins use `hasCapability()` checks or optional chaining
- [ ] READMEs document dependencies and load order
- [ ] No direct capability usage without checks
- [ ] Dependency graph has no cycles

## Integration Points

**Works with**:
- `spec-implementer` - Validates dependencies after implementation
- `integration-validator` - Tests dependency scenarios

**Emits events**:
- `dependency:invalid` - Load order violation detected
- `load-order:warning` - Potential load order issue

**Listens for**:
- `implementation:complete` - Trigger dependency validation
