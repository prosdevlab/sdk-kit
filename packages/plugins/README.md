# SDK Kit Plugins

Essential, battle-tested plugins for SDK Kit.

## Plugin Structure

All plugins follow a consistent structure for maintainability and proper test coverage:

```
plugin-name/
├── plugin-name.ts        # Implementation (tracked by coverage)
├── index.ts              # Barrel export (excluded from coverage)
├── plugin-name.test.ts   # Unit tests
├── README.md             # Plugin documentation
└── [subdirs/]            # Optional: backend implementations, utilities, etc.
```

### Why This Structure?

1. **Coverage Tracking**: Implementation files (e.g., `poll.ts`, `storage.ts`) are tracked by coverage tools
2. **Barrel Exports**: `index.ts` files are excluded from coverage as they only re-export
3. **Consistency**: Same pattern across all plugins makes the codebase easier to navigate
4. **Type Safety**: Each plugin exports its interface for type-safe usage

### Example: Poll Plugin

```
poll/
├── poll.ts           # Core implementation
├── index.ts          # Exports: pollPlugin, PollPlugin, PollOptions, PollCondition
├── poll.test.ts      # 33 unit tests
└── README.md         # API documentation
```

**poll.ts** contains:
```typescript
export interface PollOptions { /* ... */ }
export type PollCondition = () => boolean;
export interface PollPlugin { /* ... */ }
export const pollPlugin: PluginFunction = (plugin, instance, config) => {
  // Implementation
};
```

**index.ts** contains:
```typescript
export type { PollCondition, PollOptions, PollPlugin } from './poll';
export { pollPlugin } from './poll';
```

### Example: Storage Plugin (with subdirectories)

```
storage/
├── backends/
│   ├── types.ts          # Backend interfaces
│   ├── memory.ts         # Memory backend
│   ├── localStorage.ts   # localStorage backend
│   ├── sessionStorage.ts # sessionStorage backend
│   └── cookie.ts         # Cookie backend
├── storage.ts            # Core implementation
├── index.ts              # Barrel export
├── storage.test.ts       # Unit tests
└── README.md             # API documentation
```

## Plugin Development Guidelines

### 1. Implementation File (`plugin-name.ts`)

- Export all public types and interfaces
- Export the plugin function as a named export
- Use pragmatic `any` types where flexibility is needed (Biome configured to allow)
- Include JSDoc comments for public APIs

```typescript
/**
 * Plugin Name
 *
 * Brief description of what the plugin does.
 */

export interface PluginOptions {
  // Configuration options
}

export interface PluginAPI {
  // Public API methods
}

export const pluginNamePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('plugin.name');
  plugin.defaults({ /* ... */ });
  plugin.expose({ /* ... */ });
};
```

### 2. Barrel Export (`index.ts`)

- Re-export all public types and the plugin function
- Keep it simple - no logic here
- This file is excluded from coverage

```typescript
/**
 * Plugin Name - Barrel Export
 */

export type { PluginOptions, PluginAPI } from './plugin-name';
export { pluginNamePlugin } from './plugin-name';
```

### 3. Tests (`plugin-name.test.ts`)

- Aim for 100% line coverage of implementation
- Test all public API methods
- Test edge cases and error handling
- Test lifecycle integration (sdk:ready, sdk:destroy)
- Use `vi.useFakeTimers()` for time-dependent tests
- Mock console.warn/error when testing error paths

```typescript
import { SDK } from '@lytics/sdk-kit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { pluginNamePlugin } from './plugin-name';

describe('Plugin Name', () => {
  let sdk: SDK;

  beforeEach(() => {
    sdk = new SDK();
    sdk.use(pluginNamePlugin);
  });

  afterEach(() => {
    sdk.destroy();
  });

  // Tests...
});
```

### 4. Documentation (`README.md`)

Each plugin should have comprehensive documentation:

- Overview and use cases
- Installation (if standalone)
- Configuration options
- API reference with examples
- Events emitted
- Real-world usage examples

## Testing

```bash
# Run all plugin tests
pnpm test packages/plugins/

# Run specific plugin tests
pnpm test packages/plugins/src/poll/poll.test.ts

# Run with coverage
pnpm test:coverage packages/plugins/src/poll/poll.test.ts
```

## Coverage Goals

- **Line Coverage**: 100%
- **Branch Coverage**: >85%
- **Function Coverage**: 100%

Use `pnpm test:coverage` to verify coverage for your plugin.

## Linting

Biome is configured to allow `any` types in:
- Test files (`*.test.ts`, `*.spec.ts`)
- Plugin implementations where flexibility is needed

This is intentional for pragmatic flexibility. See `biome.json` for configuration.

## Available Plugins

### Poll Plugin
Wait for external scripts, DOM elements, or custom conditions.

```typescript
await sdk.poll.waitFor(() => window.jQuery);
await sdk.poll.element('#modal');
await sdk.poll.global('window.dataLayer');
```

[Full Documentation →](./src/poll/README.md)

### Storage Plugin
Universal storage API with automatic backend selection and fallback.

```typescript
sdk.storage.set('key', { data: 'value' });
const data = sdk.storage.get('key');
```

[Full Documentation →](./src/storage/README.md)

## Contributing

When adding a new plugin:

1. Follow the structure outlined above
2. Write comprehensive tests (aim for 100% coverage)
3. Document the API in a README
4. Update this file to list the new plugin
5. Add to `biome.json` overrides if using `any` types intentionally

## Questions?

See the [main SDK Kit documentation](../../README.md) or check existing plugins for reference implementations.

