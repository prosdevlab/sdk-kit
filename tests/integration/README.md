# Integration Tests

Integration tests verify that SDK Kit components work correctly together in real-world scenarios.

## Overview

**Integration tests** focus on testing multiple components working together, whereas **unit tests** (in `packages/*/src/`) test individual functions/classes in isolation.

## Test Coverage

### Core Integration Tests (`core-integration.test.ts`)

Tests the integration between:
- **Multiple Plugins** - Plugins coexisting and sharing the SDK instance
- **Plugin Lifecycle** - Init, ready, and destroy event flows
- **Configuration** - Deep merging and cross-plugin config access
- **Event System** - Cross-plugin event communication and wildcards
- **Real-World Scenarios** - Complex multi-plugin interactions

### Test Statistics

- **13 integration tests** covering core SDK functionality
- **205 total tests** (192 unit + 13 integration)
- Focus on plugin interoperability and lifecycle management

## Running Tests

```bash
# Run all tests (unit + integration)
pnpm test

# Run only integration tests
pnpm test:integration

# Run only unit tests
pnpm test:unit

# Watch mode for integration tests
pnpm test:watch tests/integration/

# Coverage report
pnpm test:coverage
```

## Writing Integration Tests

Integration tests should:

1. **Test Multiple Components** - Test how components work together
2. **Use Real Implementations** - Don't mock core functionality
3. **Test Real Scenarios** - Simulate actual SDK usage patterns
4. **Verify Interactions** - Ensure plugins can communicate correctly

### Example Test Structure

```typescript
import { describe, it, expect } from 'vitest';
import { SDK } from '@prosdevlab/sdk-kit';

describe('Feature Integration', () => {
  it('should test multiple plugins working together', () => {
    const sdk = new SDK();
    
    // Register plugins
    sdk.use(plugin1);
    sdk.use(plugin2);
    sdk.init();
    
    // Test interaction
    expect(/* cross-plugin behavior */).toBe(/* expected */);
  });
});
```

## Test Scenarios Covered

### ✅ Multiple Plugin Integration
- Plugin coexistence without conflicts
- Config isolation between plugins
- Inter-plugin event communication

### ✅ Plugin Lifecycle
- Correct event emission order (ready → destroy)
- Plugin initialization timing
- Re-initialization prevention

### ✅ Configuration Management
- Deep config merging across plugins
- Config updates through plugin APIs
- Default value handling

### ✅ Event System
- Wildcard patterns across plugin boundaries
- Event unsubscription
- Multiple handlers per event

### ✅ Real-World Scenarios
- Complex multi-plugin workflows
- Error handling across plugins
- Storage, validation, and analytics patterns

## Adding New Integration Tests

When adding new features or plugins, consider adding integration tests for:

1. **Cross-Plugin Interaction** - How does this work with other plugins?
2. **Lifecycle Integration** - Does it handle init/destroy correctly?
3. **Configuration Impact** - How does config affect multiple plugins?
4. **Event Flow** - Can plugins communicate via events?

## Related

- **Unit Tests**: `packages/*/src/**/*.test.ts` - Test individual components
- **Runtime Tests**: `examples/minimal-sdk/runtime-test.js` - Quick smoke tests
- **E2E Tests**: Future - Browser-based end-to-end tests

## CI/CD

Integration tests run automatically in CI:
- On every PR
- On push to main
- Part of the release process

See `.github/workflows/ci.yml` for CI configuration.

