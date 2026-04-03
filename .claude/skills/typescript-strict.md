---
name: typescript-strict
description: TypeScript strict mode requirements and type safety patterns for SDK Kit
version: 1.0.0
phase: null
spec_files:
  - tsconfig.json
  - .cursorrules
concepts:
  - strict-mode
  - type-safety
  - capability-composition
  - module-augmentation
  - no-any-types
detection:
  patterns: ["tsconfig\\.json"]
  files: ["**/*.ts", "**/*.d.ts"]
---

# TypeScript Strict Mode

## Core Concepts

SDK Kit uses **strict TypeScript** with zero tolerance for `any` in public APIs.

### Compiler Settings

```json
{
  "compilerOptions": {
    "strict": true,                    // All strict checks enabled
    "noImplicitAny": true,             // No implicit any
    "strictNullChecks": true,          // Explicit null/undefined
    "strictFunctionTypes": true,       // Contravariant function params
    "strictPropertyInitialization": true,
    "noImplicitThis": true,
    "alwaysStrict": true
  }
}
```

**Philosophy**: Type safety catches bugs at compile-time, not runtime.

### Type Export Rules

```typescript
// ✅ GOOD: Export types with implementation
export interface SDK {
  use(plugin: PluginFunction): void;
  ready(): Promise<void>;
}

export class SDKClass implements SDK {
  // Implementation
}

// ✅ GOOD: Export type-only
export type { Plugin, PluginFunction, Config };

// ❌ BAD: No type export
class MyClass {
  public method(): void {} // Type not exported
}
```

**Rule**: If it's public API, export its type.

### No `any` in Public APIs

```typescript
// ❌ BAD: any in public API
export function process(data: any): void {
  // any is a type hole
}

// ✅ GOOD: Use generics
export function process<T>(data: T): void {
  // Type-safe
}

// ✅ GOOD: Use unknown for truly unknown types
export function process(data: unknown): void {
  if (typeof data === 'string') {
    // Type narrowing
  }
}

// ✅ ACCEPTABLE: any in private/internal code (with comment)
function internalHelper(data: any): void {
  // Internal only: type enforced at public boundary
}
```

**Rule**: `any` is banned in exported types, acceptable internally with justification.

### Explicit Return Types

```typescript
// ❌ BAD: Inferred return type
export function getData() {
  return { value: 123 };
}

// ✅ GOOD: Explicit return type
export function getData(): { value: number } {
  return { value: 123 };
}

// ✅ BETTER: Named type
export interface Data {
  value: number;
}

export function getData(): Data {
  return { value: 123 };
}
```

**Rule**: All exported functions must declare return types explicitly.

## Code Patterns

### Capability Composition (Intersection Types)

SDK Kit's plugin system uses **intersection types** for capability composition:

```typescript
// Base capabilities
interface Emitter {
  on(event: string, handler: Function): void;
  emit(event: string, data?: unknown): void;
}

interface Defaulter {
  defaults(config: Record<string, unknown>): void;
}

interface Exposer {
  expose(methods: Record<string, Function>): void;
}

// Composed type
type Plugin = Emitter & Defaulter & Exposer;

// Usage
function myPlugin(plugin: Plugin): void {
  // Has all capabilities
  plugin.defaults({ key: 'value' });
  plugin.expose({ method: () => {} });
  plugin.emit('ready');
}
```

**Pattern**: Use `&` to compose capabilities, not class inheritance.

### Generic Constraints

```typescript
// ✅ GOOD: Constrained generic
export function extend<T extends Record<string, unknown>>(
  base: T,
  extension: Partial<T>
): T {
  return { ...base, ...extension };
}

// ✅ GOOD: Multiple constraints
export function transform<
  TInput extends object,
  TOutput extends object
>(input: TInput): TOutput {
  // Type-safe transformation
}
```

**Pattern**: Constrain generics to ensure type safety.

### Type Guards

```typescript
// Type guard for runtime checking
export function isSDK(value: unknown): value is SDK {
  return (
    typeof value === 'object' &&
    value !== null &&
    'use' in value &&
    'ready' in value
  );
}

// Usage
export function process(value: unknown): void {
  if (isSDK(value)) {
    // TypeScript knows value is SDK here
    value.use(plugin);
  }
}
```

**Pattern**: Use type guards to narrow `unknown` to specific types.

### Module Augmentation (Phase 3+)

```typescript
// In plugin file
declare module '@prosdevlab/sdk-kit' {
  interface SDK {
    // Extend SDK interface with plugin methods
    storage: {
      get(key: string): string | null;
      set(key: string, value: string): void;
    };
  }
}

// Now TypeScript knows about sdk.storage
import type { SDK } from '@prosdevlab/sdk-kit';

const sdk: SDK = createSDK();
sdk.storage.get('key'); // Type-safe!
```

**Pattern**: Use module augmentation to extend SDK types (Phase 3).

### Optional Chaining for Plugin Dependencies

```typescript
// Phase 3: Plugins may depend on other plugins
function myPlugin(plugin: Plugin, instance: SDK): void {
  // Safe access to optional capability
  plugin.log?.('Starting plugin');

  // With hasCapability check
  if (instance.hasCapability('log')) {
    instance.log('Has logging capability');
  }
}
```

**Pattern**: Use `?.` for optional plugin capabilities.

### Discriminated Unions

```typescript
// Different event types
type SDKEvent =
  | { type: 'ready'; timestamp: number }
  | { type: 'error'; error: Error }
  | { type: 'custom'; name: string; data: unknown };

function handleEvent(event: SDKEvent): void {
  switch (event.type) {
    case 'ready':
      // TypeScript knows event.timestamp exists
      console.log(event.timestamp);
      break;
    case 'error':
      // TypeScript knows event.error exists
      console.error(event.error);
      break;
    case 'custom':
      // TypeScript knows event.name and event.data exist
      console.log(event.name, event.data);
      break;
  }
}
```

**Pattern**: Use discriminated unions for type-safe event handling.

### Const Assertions

```typescript
// Infer literal types
export const EVENTS = {
  READY: 'sdk:ready',
  ERROR: 'sdk:error',
} as const;

// Type is { readonly READY: "sdk:ready", readonly ERROR: "sdk:error" }
// Not { READY: string, ERROR: string }

type EventName = typeof EVENTS[keyof typeof EVENTS];
// Type is "sdk:ready" | "sdk:error"
```

**Pattern**: Use `as const` for literal type inference.

## JSDoc Requirements

All exported APIs must have JSDoc comments:

```typescript
/**
 * Creates a new SDK instance
 *
 * @param config - SDK configuration options
 * @param config.name - SDK instance name
 * @param config.version - Optional SDK version
 * @returns Configured SDK instance
 *
 * @example
 * ```typescript
 * const sdk = createSDK({ name: 'my-sdk' });
 * await sdk.ready();
 * ```
 */
export function createSDK(config: SDKConfig): SDK {
  return new SDKClass(config);
}
```

**Required elements**:
- Description
- `@param` for each parameter
- `@returns` for return value
- `@example` for complex APIs

## Type Testing

Verify types behave correctly:

```typescript
import { describe, it, expectTypeOf } from 'vitest';
import type { SDK, Plugin } from './sdk';

describe('SDK types', () => {
  it('should have correct method signatures', () => {
    expectTypeOf<SDK>().toHaveProperty('use');
    expectTypeOf<SDK['use']>().parameter(0).toMatchTypeOf<Plugin>();
  });

  it('should not allow any', () => {
    // This test would fail if any types leak into public API
    expectTypeOf<SDK['config']>().not.toBeAny();
  });
});
```

## Anti-Patterns

- ❌ **`any` in public APIs** - Use `unknown` or generics instead
- ❌ **Implicit return types** - Always declare return types explicitly
- ❌ **Type assertions (`as`)** - Prefer type guards and narrowing
- ❌ **`@ts-ignore` comments** - Fix the type error, don't suppress it
- ❌ **Non-null assertion (`!`)** - Use explicit checks instead
- ❌ **Classes for plugins** - Use functions with typed parameters
- ❌ **String literal event names** - Use const assertions for type safety
- ❌ **Mutable config after init** - Use `Readonly<T>` for config types
- ❌ **Missing JSDoc** - All exports must be documented
- ❌ **Overly complex types** - Keep types simple and composable

## Key Files

- `/tsconfig.json` - TypeScript compiler configuration
- `/.cursorrules` - Coding conventions including TypeScript rules
- `/packages/core/src/types.ts` - Core type definitions
- `/packages/*/src/index.ts` - Package exports (must export types)
