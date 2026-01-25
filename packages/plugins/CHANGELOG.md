# @lytics/sdk-kit-plugins

## 1.0.0

### Minor Changes

- 2114119: Phase 3: Plugin Extensibility - Adds plugin-to-plugin capabilities via hold() and hasCapability()

  **Core SDK (@lytics/sdk-kit)**

  - Add Extensible capability interface with hold() and hasCapability()
  - Implement capability registry for plugin-to-plugin communication
  - Add module augmentation support for type-safe held capabilities
  - Add load order validation and error handling

  **Plugins (@lytics/sdk-kit-plugins)**

  - Add logging plugin with Pino (Node.js) and console fallback (browser)
  - Add logging integration to storage, transport, and queue plugins
  - Add privacy-first logging (never logs PII, values, bodies, or auth headers)
  - Add privacy tests for all plugins

  **Breaking Changes**
  None - all changes are additive and backward compatible. Plugins use optional chaining for held capabilities.

  **Migration Guide**
  No changes needed for existing users. To adopt logging:

  ```typescript
  import { loggingPlugin, storagePlugin } from "@lytics/sdk-kit-plugins";

  const sdk = new SDK({ logging: { level: "debug" } });
  sdk.use(loggingPlugin).use(storagePlugin); // Load logging first
  await sdk.init();
  ```

### Patch Changes

- Updated dependencies [2114119]
  - @lytics/sdk-kit@0.2.0

## 0.1.3

### Patch Changes

- 510ab21: Add support for plain text content type in transport plugin

  - Add optional `contentType` field to `TransportRequest` interface
  - Support `contentType: 'text/plain'` to send raw text bodies without JSON serialization
  - Default to `'application/json'` for backward compatibility
  - Add tests for plain text requests

## 0.1.2

### Patch Changes

- f8d9b3f: Fix ESM module resolution by using tsup bundler

  Switch from raw TypeScript compilation to tsup bundler to properly handle ESM module resolution. This fixes the issue where internal relative imports were missing .js extensions, causing runtime errors in ESM environments like Vitest.

  Key changes:

  - Add tsup as build tool with ESM-only output
  - Bundle all code into single index.js (no internal relative imports)
  - Generate proper type declarations with bundled output
  - Maintain source maps for debugging
  - ESM-only (no CommonJS support)

## 0.1.1

### Patch Changes

- Updated dependencies [8ccebf3]
  - @lytics/sdk-kit@0.1.1
