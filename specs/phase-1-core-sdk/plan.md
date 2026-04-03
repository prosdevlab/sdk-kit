# Implementation Plan - Phase 1: Core SDK

**Version:** 1.0  
**Last Updated:** December 16, 2025

---

## Implementation Strategy

### Approach

**Bottom-Up Implementation** - Build from types → capabilities → SDK class

**Rationale:**
- Types define contracts (compile-time safety)
- Capabilities are isolated, testable units
- SDK class composes capabilities
- Tests validate integration

### Phases

```
1. Foundation (Types) → 2. Capabilities → 3. Integration (SDK) → 4. Validation (Tests)
```

---

## Detailed Implementation

### Phase 1: Foundation - TypeScript Types

**Goal:** Define all type contracts before implementation

**Files to Create:**
```
packages/core/src/types/
├── index.ts           # Re-exports all types
├── plugin.types.ts    # Plugin system types
├── sdk.types.ts       # SDK class types
└── capability.types.ts # Capability interfaces
```

**Key Types:**

```typescript
// plugin.types.ts
export interface Namespaced {
  ns(namespace: string): void;
}

export interface Emitter {
  on(event: string, handler: (...args: any[]) => void): () => void;
  off(event: string, handler: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
}

export interface Defaulter {
  defaults(config: Record<string, any>): void;
}

export interface Exposer {
  expose(api: Record<string, any>): void;
}

export interface Requirer {
  mustEnable(): void;
}

export interface Plugin
  extends Namespaced, Emitter, Defaulter, Exposer, Requirer {}

export type PluginFunction = (
  plugin: Plugin,
  instance: SDK,
  config: Config
) => void;
```

**Dependencies:** None  
**Estimate:** 2-3 hours  
**Tests:** Type-only exports, no runtime tests needed

---

### Phase 2: Capabilities - Implementation

**Goal:** Build isolated, testable capability modules

#### 2.1 Event Emitter Capability

**File:** `packages/core/src/capabilities/emitter.ts`

**Implementation:**
```typescript
export class Emitter {
  private listeners: Map<string, Set<Function>> = new Map();

  on(event: string, handler: (...args: any[]) => void): () => void {
    // Add listener, return unsubscribe function
  }

  off(event: string, handler: (...args: any[]) => void): void {
    // Remove listener
  }

  emit(event: string, ...args: any[]): void {
    // Emit to exact matches + wildcard matches
  }

  private matchesWildcard(event: string, pattern: string): boolean {
    // 'widget.show' matches 'widget.*', '*.show', '*'
  }

  removeAllListeners(): void {
    // Cleanup
  }
}
```

**Key Features:**
- Wildcard support (`widget.*`, `*.show`, `*`)
- Unsubscribe function returned from `on()`
- No memory leaks (proper cleanup)

**Tests:**
- Subscribe and emit
- Wildcard patterns
- Unsubscribe functionality
- Multiple listeners per event

**Dependencies:** Types  
**Estimate:** 2-3 hours  
**Can run in parallel:** Yes [P]

---

#### 2.2 Config Capability

**File:** `packages/core/src/capabilities/config.ts`

**Implementation:**
```typescript
export class Config {
  private data: Record<string, any> = {};
  private required = new Set<string>();

  constructor(initialConfig: Record<string, any> = {}) {
    this.data = { ...initialConfig };
  }

  defaults(config: Record<string, any>): void {
    // Deep merge (new values don't overwrite existing)
    this.data = deepMerge(config, this.data);
  }

  get<T = any>(path: string): T {
    // Get by dot-notation path: 'my.plugin.setting'
  }

  set(path: string, value: any): void {
    // Set by dot-notation path
  }

  markRequired(namespace?: string): void {
    // Mark plugin as required
  }

  getAll(): Record<string, any> {
    return { ...this.data };
  }
}
```

**Key Features:**
- Dot-notation paths (`my.plugin.setting`)
- Deep merge for defaults
- Immutable getAll (returns copy)

**Tests:**
- Get/set by path
- Deep merge behavior
- Nested object handling

**Dependencies:** Types, `util/deep-merge.ts`  
**Estimate:** 2 hours  
**Can run in parallel:** Yes [P]

---

#### 2.3 Lifecycle Capability

**File:** `packages/core/src/capabilities/lifecycle.ts`

**Implementation:**
```typescript
export class Lifecycle {
  private initHooks: Array<() => void | Promise<void>> = [];
  private destroyHooks: Array<() => void | Promise<void>> = [];
  private emitter: Emitter;

  constructor(emitter: Emitter) {
    this.emitter = emitter;
  }

  onInit(hook: () => void | Promise<void>): void {
    this.initHooks.push(hook);
  }

  onDestroy(hook: () => void | Promise<void>): void {
    this.destroyHooks.push(hook);
  }

  async runInit(): Promise<void> {
    // Run all init hooks in order
    // Emit 'sdk:ready' when done
  }

  async runDestroy(): Promise<void> {
    // Run all destroy hooks in reverse order
    // Emit 'sdk:destroy' when done
  }
}
```

**Key Features:**
- Support sync and async hooks
- Hooks run in order (init) or reverse (destroy)
- Emits lifecycle events

**Tests:**
- Sync hooks
- Async hooks
- Hook ordering
- Error handling

**Dependencies:** Types, Emitter  
**Estimate:** 1-2 hours  
**Can run in parallel:** Yes [P]

---

#### 2.4 Namespace Capability

**File:** `packages/core/src/capabilities/namespace.ts`

**Implementation:**
```typescript
export class Namespace {
  name: string = '';

  ns(namespace: string): void {
    if (this.name) {
      throw new Error('Namespace already set');
    }
    this.name = namespace;
  }
}
```

**Key Features:**
- Simple namespace storage
- Single-assignment (can't change once set)

**Tests:**
- Set namespace
- Prevent re-assignment

**Dependencies:** Types  
**Estimate:** 30 minutes  
**Can run in parallel:** Yes [P]

---

#### 2.5 Expose Capability

**File:** `packages/core/src/capabilities/expose.ts`

**Implementation:**
```typescript
export class Expose {
  private sdk: any; // SDK instance

  constructor(sdk: any) {
    this.sdk = sdk;
  }

  expose(api: Record<string, any>): void {
    // Merge API into SDK instance
    Object.assign(this.sdk, api);
  }
}
```

**Key Features:**
- Adds plugin methods to SDK instance
- Simple Object.assign approach

**Tests:**
- Expose single method
- Expose multiple methods
- No conflicts

**Dependencies:** Types  
**Estimate:** 30 minutes  
**Can run in parallel:** Yes [P]

---

### Phase 3: Integration - SDK Class

**Goal:** Compose capabilities into main SDK class

**File:** `packages/core/src/sdk.ts`

**Implementation:**
```typescript
export class SDK {
  private plugins: Map<string, Plugin> = new Map();
  private emitter: Emitter;
  private config: Config;
  private lifecycle: Lifecycle;
  private isInitialized = false;

  constructor(config: SDKConfig) {
    this.emitter = new Emitter();
    this.config = new Config(config);
    this.lifecycle = new Lifecycle(this.emitter);
  }

  use(pluginFn: PluginFunction): this {
    // Create capabilities for this plugin
    const namespace = new Namespace();
    const expose = new Expose(this);

    // Compose Plugin object
    const plugin: Plugin = {
      ns: namespace.ns.bind(namespace),
      defaults: this.config.defaults.bind(this.config),
      mustEnable: () => this.config.markRequired(),
      expose: expose.expose.bind(expose),
      on: this.emitter.on.bind(this.emitter),
      off: this.emitter.off.bind(this.emitter),
      emit: this.emitter.emit.bind(this.emitter),
    };

    // Execute plugin function
    pluginFn(plugin, this, this.config);

    // Store plugin
    this.plugins.set(namespace.name, plugin);

    return this;
  }

  async init(): Promise<void> {
    if (this.isInitialized) {
      console.warn('SDK already initialized');
      return;
    }

    await this.lifecycle.runInit();
    this.isInitialized = true;
    this.emitter.emit('sdk:ready');
  }

  async destroy(): Promise<void> {
    await this.lifecycle.runDestroy();
    this.plugins.clear();
    this.emitter.removeAllListeners();
    this.isInitialized = false;
  }

  // Proxy methods
  get<T = any>(path: string): T {
    return this.config.get(path);
  }

  on(event: string, handler: (...args: any[]) => void): () => void {
    return this.emitter.on(event, handler);
  }

  emit(event: string, ...args: any[]): void {
    this.emitter.emit(event, ...args);
  }
}
```

**Key Features:**
- Capability composition via `use()`
- Method chaining (`sdk.use().use().init()`)
- Proper initialization checks
- Clean destroy

**Tests:**
- Plugin registration
- Multiple plugins
- Init/destroy lifecycle
- Event delegation
- Config delegation

**Dependencies:** All capabilities  
**Estimate:** 2-3 hours

---

### Phase 4: Utilities

**Goal:** Implement helper functions

#### 4.1 Deep Merge

**File:** `packages/core/src/util/deep-merge.ts`

```typescript
export function deepMerge(
  target: Record<string, any>,
  source: Record<string, any>
): Record<string, any> {
  // Deep merge objects, source wins conflicts
}
```

**Tests:**
- Shallow merge
- Deep merge
- Array handling
- Null/undefined handling

**Dependencies:** None  
**Estimate:** 1 hour

---

### Phase 5: Validation - Tests & Examples

#### 5.1 Unit Tests

**Coverage Requirements:**
- SDK class: 100%
- Capabilities: >90% each
- Utilities: 100%
- Overall: >80%

**Test Structure:**
```
packages/core/src/
├── sdk.test.ts
├── capabilities/
│   ├── emitter.test.ts
│   ├── config.test.ts
│   ├── lifecycle.test.ts
│   └── expose.test.ts
└── util/
    └── deep-merge.test.ts
```

**Dependencies:** All implementation  
**Estimate:** 3-4 hours

---

#### 5.2 Example SDK

**File:** `examples/minimal-sdk/src/index.ts`

```typescript
import { SDK } from '@prosdevlab/sdk-kit';

// Example plugin
function greetPlugin(plugin, instance, config) {
  plugin.ns('greet');
  plugin.defaults({ greet: { name: 'World' } });
  
  plugin.expose({
    greet() {
      const name = config.get('greet.name');
      console.log(`Hello, ${name}!`);
      plugin.emit('greet:called', { name });
    }
  });
  
  instance.on('sdk:ready', () => {
    console.log('SDK initialized!');
  });
}

// Usage
const sdk = new SDK({ name: 'my-sdk' });
sdk.use(greetPlugin);
await sdk.init();

sdk.greet(); // "Hello, World!"
```

**Dependencies:** SDK implementation  
**Estimate:** 1 hour

---

## Testing Strategy

### Unit Tests (Vitest)
- Test each capability in isolation
- Mock dependencies where needed
- 100% coverage for public APIs

### Integration Tests
- Test SDK + multiple plugins
- Test event flow across plugins
- Test config sharing across plugins

### Example Validation
- Example SDK must run without errors
- Demonstrate all core features
- Include comments explaining patterns

---

## Build & Deployment

### Build Process
```bash
pnpm build                    # Build all packages
pnpm -F "@prosdevlab/sdk-kit" dev # Watch mode
```

### Output Validation
- [ ] ESM bundle generated
- [ ] CJS bundle generated
- [ ] Type declarations generated
- [ ] Source maps present
- [ ] Bundle size < 10KB gzipped

---

## Risks & Dependencies

### External Dependencies
- **None** - Zero runtime dependencies by design

### Internal Dependencies
```
Types → Capabilities → SDK → Tests → Example
  ↓         ↓           ↓
Utils ──────┘           │
                        ↓
                    Validation
```

### Risk Management
- Start with types (define contracts first)
- Test capabilities in isolation (catch issues early)
- Integration tests catch composition issues
- Example validates real-world usage

---

## Definition of Done

- [ ] All files implemented per spec
- [ ] Unit tests written and passing
- [ ] Test coverage > 80%
- [ ] Type checking passes (strict mode)
- [ ] Linting passes (Biome)
- [ ] Example SDK runs successfully
- [ ] Documentation updated (JSDoc)
- [ ] Code reviewed
- [ ] Merged to main

---

## Next Steps

After Phase 1 completion:
1. **Phase 2:** Essential plugins (storage, events, conditions)
2. **Phase 3:** Framework adapters (React, Vue, Svelte)
3. **Phase 4:** Real-world integration (production use case)

