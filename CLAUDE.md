# SDK Kit - AI Assistant Context

## Project Overview

**SDK Kit** is a TypeScript framework for building JavaScript SDKs with a functional plugin architecture, inspired by JSTag3 (Lytics' internal SDK).

**Mission:** Extract proven SDK patterns into an open-source framework.

## Core Architecture

### Functional Plugin System
```typescript
function myPlugin(
  plugin: Plugin,    // Capabilities: ns, defaults, expose, emit
  instance: SDK,     // SDK instance
  config: Config     // Configuration
): void {
  plugin.ns('my.plugin');
  plugin.defaults({ my: { setting: 'value' } });
  plugin.expose({ myMethod() {} });
  instance.on('sdk:ready', () => {});
}
```

### Key Principles
1. **Functional plugins** (not classes)
2. **Capability injection** (TypeScript intersections)
3. **Type-safe** (strict TypeScript)
4. **Tree-shakeable** (build-time exclusion)
5. **Zero dependencies** (core package)

## Current Phase

**Phase 1: Foundation** (Core SDK) - ✅ **COMPLETE**
- [x] Monorepo setup (pnpm + Turborepo)
- [x] Spec-driven workflow established
- [x] Build pipeline validated
- [x] Core SDK implementation
- [x] Unit tests (98.97% coverage - exceeded 80% target)
- [x] Example SDK

**Phase 2: Essential Plugins** - ✅ **COMPLETE**
- [x] Storage plugin (localStorage, sessionStorage, cookies)
- [x] Consent plugin (GDPR/CCPA helpers)
- [x] Context plugin (page/device info capture)
- [x] Poll plugin (wait for conditions)
- [x] Queue plugin (event batching)
- [x] Transport plugin (HTTP abstraction)

**Phase 3: Plugin Extensibility** - 📋 **NEXT**
- [ ] Plugin-to-plugin capabilities via `hold()`
- [ ] Dependency checking via `hasCapability()`
- [ ] Logging plugin as reference implementation
- [ ] Load order validation
- [ ] Target: >90% test coverage

See `specs/phase-3-plugin-extensibility/spec.md` for details.

## Project Structure

```
packages/
├── core/              # @lytics/sdk-kit - Main SDK framework
├── plugins/           # @lytics/sdk-kit-plugins - Essential plugins
└── testing/           # @lytics/sdk-kit-testing - Test utilities
```

## Implementation Strategy

### Phase 1: Core SDK
1. Define types (Plugin, SDK, Config)
2. Implement capabilities (Emitter, Config, Lifecycle)
3. Build SDK class with plugin system
4. Write tests

### Phase 2: Essential Plugins
1. Storage plugin (localStorage/sessionStorage)
2. Events plugin (enhanced events)
3. Conditions plugin (display logic)
4. Tracking plugin (generic tracking)

## Key Design Decisions

### Why Functional Plugins?
- Explicit dependencies via parameters
- Better tree-shaking
- No `this` binding issues
- Inspired by JSTag3's proven patterns

### Why Promises?
- JSTag3 used callbacks for IE11 (no longer needed)
- Modern browsers support async/await
- Better DX

### Build-Time Exclusion
```typescript
if (!PLUGIN_EXCLUDED_STORAGE) {
  sdk.use(storagePlugin);
}
```
Ship only what's needed, learned from JSTag3.

## Real-World Use Case

**Pathfora-TS** will be built on SDK Kit (Phase 3+):
- Widget system
- Display conditions
- Lytics tracking
- A/B testing
- Content recommendations

## AI Agent System

SDK Kit uses a **universal agent architecture** for AI-assisted development.

**Agents** (`.claude/agents/`) - 6 reusable process definitions:
- **spec-implementer** - Implements features from any phase specification
- **regression-guardian** - Ensures no breaking changes to public APIs
- **dependency-validator** - Validates plugin dependencies and load order
- **type-reviewer** - Deep TypeScript review for complex type systems
- **integration-validator** - Tests cross-component integration scenarios
- **orchestrator** - Coordinates multi-package changes

**Skills** (`.claude/skills/`) - Phase-specific knowledge modules:
- **Phase patterns**: Phase 1 (core SDK), Phase 2 (essential plugins), Phase 3 (plugin extensibility)
- **Universal patterns**: Monorepo structure, testing strategies, TypeScript strict mode

**Philosophy**: Agents = process definitions (how to do work), Skills = knowledge modules (what to build). This mirrors SDK Kit's functional plugin architecture.

See `.claude/README.md` for complete documentation and usage examples.

## Development Workflow

We follow a **spec-driven approach**:
1. **Specs** in `specs/` define features (vision, implementation, tasks)
2. **GitHub issues** track progress (linked to specs)
3. **Milestones** group issues by phase
4. **Implementation** follows specs exactly (with AI agent assistance)

See `WORKFLOW.md` for detailed process.

## Related Projects

- **JSTag3**: Internal Lytics SDK (inspiration for patterns)
- **Pathfora JS**: [github.com/lytics/pathforajs](https://github.com/lytics/pathforajs) (current)
- **Pathfora-TS**: Separate repo (future, built on SDK Kit)

## Development Commands

```bash
pnpm build                        # Build all
pnpm test                         # Test all
pnpm -F "@lytics/sdk-kit" dev     # Watch core
```

## Code Conventions

- Use strict TypeScript
- Functional patterns over classes
- Export types with implementations
- Use Conventional Commits
- Biome for linting/formatting

## Anti-Patterns

- ❌ Classes for plugins (use functions)
- ❌ Runtime dependencies in core
- ❌ `any` types in public APIs
- ❌ Mutable config after init

See `.cursorrules` for detailed coding guidelines.

