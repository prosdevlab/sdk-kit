# @lytics/sdk-kit-plugins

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
