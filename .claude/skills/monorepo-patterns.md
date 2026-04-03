---
name: monorepo-patterns
description: SDK Kit monorepo structure, build pipeline, and package management
version: 1.0.0
phase: null
spec_files:
  - package.json
  - turbo.json
  - pnpm-workspace.yaml
concepts:
  - workspace-dependencies
  - turborepo-pipeline
  - zero-dependency-core
  - changeset-versioning
detection:
  patterns: ["pnpm-workspace\\.yaml", "turbo\\.json"]
  files: ["packages/*/package.json"]
---

# Monorepo Patterns

## Core Concepts

SDK Kit uses a **pnpm workspace** monorepo with **Turborepo** for build orchestration and **Changesets** for versioning.

### Package Hierarchy

```
packages/
├── core/              # @prosdevlab/sdk-kit
│                      # ZERO runtime dependencies
│                      # Foundation for all other packages
├── plugins/           # @prosdevlab/sdk-kit-plugins
│                      # Depends on: core
│                      # Essential plugins (storage, consent, etc.)
└── testing/           # @prosdevlab/sdk-kit-testing
                       # Depends on: core
                       # Test utilities for plugin authors
```

**Critical Rule**: The `core` package must have **ZERO runtime dependencies**. This ensures:
- Maximum tree-shakability
- No version conflicts for consumers
- Minimal bundle size

### Workspace Dependencies

Use workspace protocol for internal dependencies:

```json
{
  "dependencies": {
    "@prosdevlab/sdk-kit": "workspace:*"
  }
}
```

The `workspace:*` protocol ensures:
- Always uses local version during development
- Replaced with version range at publish time
- Type safety across packages

### Build Pipeline (Turborepo)

```json
{
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**"]
    },
    "test": {
      "dependsOn": ["build"]
    }
  }
}
```

**Key behaviors**:
- `^build` means "build dependencies first"
- Caching based on inputs (src/) and outputs (dist/)
- Parallel execution when no dependencies

### Build Commands

```bash
# Build everything (respects dependency order)
pnpm build

# Build specific package
pnpm -F "@prosdevlab/sdk-kit" build

# Watch mode for development
pnpm -F "@prosdevlab/sdk-kit" dev

# Test all packages
pnpm test

# Run command in all packages
pnpm -r <command>
```

### Versioning with Changesets

1. **Create changeset** after making changes:
   ```bash
   pnpm changeset
   ```

2. **Version packages** when ready to release:
   ```bash
   pnpm changeset version
   ```

3. **Publish** to npm:
   ```bash
   pnpm changeset publish
   ```

**Changeset types**:
- `major`: Breaking changes
- `minor`: New features (backward compatible)
- `patch`: Bug fixes

### Package Exports

All packages use modern exports field:

```json
{
  "exports": {
    ".": {
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js"
    }
  },
  "files": ["dist", "README.md"]
}
```

This ensures:
- Only built files are published
- TypeScript types are discoverable
- ESM-first with proper type resolution

## Code Patterns

### Adding a New Package

1. Create directory in `packages/`
2. Add `package.json` with workspace dependencies
3. Update `pnpm-workspace.yaml` if needed (auto-detects packages/*)
4. Run `pnpm install` to link workspaces
5. Add to build pipeline if needed

### Cross-Package Imports

```typescript
// In packages/plugins/src/storage.ts
import type { SDK, Plugin } from '@prosdevlab/sdk-kit';

// Types and runtime both imported from workspace
```

### Build Output

All packages build to `dist/`:
- `dist/index.js` - ESM bundle
- `dist/index.d.ts` - TypeScript declarations
- `dist/**/*.js` - Individual modules (for tree-shaking)

## Testing Requirements

- Unit tests run in each package independently
- Integration tests may span packages (use workspace imports)
- E2E tests coordinate multiple packages

## Key Files

- `/package.json` - Root package with workspace scripts
- `/pnpm-workspace.yaml` - Workspace configuration
- `/turbo.json` - Build pipeline configuration
- `/.changeset/config.json` - Versioning configuration
- `/packages/*/package.json` - Individual package manifests

## Anti-Patterns

- ❌ **Runtime dependencies in core** - Breaks tree-shaking and increases bundle size
- ❌ **Relative imports across packages** - Use workspace dependencies instead
- ❌ **Publishing without changeset** - Breaks semantic versioning
- ❌ **Circular dependencies** - Package hierarchy must be acyclic
- ❌ **Skipping build before test** - Tests must run against built artifacts
- ❌ **Manual version bumps** - Always use changesets
