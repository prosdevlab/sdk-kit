# SDK Kit - AI Assistant Context

## Project Overview

**SDK Kit** is a TypeScript framework for building JavaScript SDKs with a functional plugin architecture.

**Mission:** Extract proven SDK patterns (from Lytics' JSTag3) into an open-source framework.

**Key Differentiator:** Functional plugins with capability injection instead of class-based architecture.

## Core Architecture

### Functional Plugin System

```typescript
function myPlugin(
  plugin: Plugin,    // Capabilities: ns, defaults, expose, emit, hold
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

1. **Functional plugins** - Not classes, explicit dependencies via parameters
2. **Capability injection** - TypeScript intersections (`Plugin & Emitter & Defaulter`)
3. **Type-safe** - Strict TypeScript, no `any` in public APIs
4. **Tree-shakeable** - Build-time plugin exclusion
5. **Zero dependencies** - Core package has no external deps

## Current Status

**Phase 1: Foundation** ✅ **COMPLETE**
- Monorepo (pnpm + Turborepo), Core SDK, 98.97% coverage

**Phase 2: Essential Plugins** ✅ **COMPLETE**
- Storage, Consent, Context, Poll, Queue, Transport plugins

**Phase 3: Plugin Extensibility** 🚧 **IN PROGRESS**
- Plugin-to-plugin capabilities (`hold()`, `hasCapability()`)
- Logging plugin as reference implementation
- Load order validation, >90% test coverage

See `specs/phase-3-plugin-extensibility/` for detailed specifications.

## Project Structure

```
sdk-kit/
├── packages/
│   ├── core/              # @lytics/sdk-kit - Main SDK framework
│   ├── plugins/           # @lytics/sdk-kit-plugins - Essential plugins
│   └── testing/           # @lytics/sdk-kit-testing - Test utilities
├── specs/                 # Phase specifications
├── examples/              # Example implementations
└── .claude/               # AI agent system
    ├── agents/            # 8 universal agents (process definitions)
    ├── skills/            # 8 skills (knowledge modules)
    └── hooks/             # 4 workflow automation hooks
```

## AI Development System

SDK Kit uses a **universal agent architecture** for AI-assisted development.

### Agents (Process Definitions)

**Implementation agents:**
- `spec-implementer` - Implements features from specs
- `plugin-integrator` - Adds features to existing plugins (with plan mode)

**Validation agents:**
- `regression-guardian` - Ensures no breaking changes
- `dependency-validator` - Validates plugin load order
- `type-reviewer` - Deep TypeScript review (Opus)
- `integration-validator` - Cross-component testing
- `pre-commit-validator` - Comprehensive pre-commit checks

**Coordination:**
- `orchestrator` - Coordinates multi-package changes (Opus)

### Skills (Knowledge Modules)

**Phase-specific:**
- `phase-1-core-sdk` - Core SDK patterns
- `phase-2-essential-plugins` - Plugin development
- `phase-3-plugin-extensibility` - Plugin-to-plugin capabilities

**Universal:**
- `monorepo-patterns` - Workspace & build patterns
- `testing-patterns` - Testing strategies
- `typescript-strict` - TypeScript strict mode
- `plugin-logging-patterns` - Privacy-safe logging
- `incremental-verification` - Test-as-you-go workflow

### Workflow Automation Hooks

**Fast, deterministic checks during development:**

```bash
./.claude/hooks/quick-verify    # Typecheck + lint + component tests (5s)
./.claude/hooks/privacy-guard   # Block logging sensitive data
./.claude/hooks/coverage-check  # Enforce phase coverage (80%/90%)
./.claude/hooks/smart-test      # Run only affected tests
```

**Philosophy:** Agents provide intelligent assistance, hooks provide fast validation.

**See:** `.claude/README.md` and `.claude/hooks/README.md` for complete documentation.

## Development Workflow

We follow a **spec-driven approach**:

1. **Specs** define features (`specs/` directory)
2. **GitHub issues** track progress (linked to specs)
3. **Implementation** follows specs exactly
4. **Agents assist** with planning and implementation
5. **Hooks validate** incrementally during development

See `WORKFLOW.md` for detailed process.

## Development Commands

```bash
# Build & Test
pnpm build                        # Build all packages
pnpm test                         # Test all packages
pnpm test --coverage              # With coverage report

# Package-specific
pnpm -F "@lytics/sdk-kit" dev     # Watch core
pnpm -F "@lytics/sdk-kit-plugins" typecheck

# Workflow automation (fast feedback)
./.claude/hooks/quick-verify      # After editing a component
./.claude/hooks/smart-test        # Test only what changed
```

## Code Conventions

**TypeScript:**
- Strict mode enabled (`noImplicitAny`, `strictNullChecks`)
- No `any` in public APIs
- Explicit return types for public methods
- Module augmentation for held capabilities (Phase 3+)

**Patterns:**
- Functional plugins (not classes)
- Capability composition via intersections
- Immutable config after `init()`
- Optional chaining for held capabilities (`plugin.log?.()`)

**Testing:**
- >80% coverage (Phase 1-2), >90% (Phase 3+)
- Privacy tests for logging code
- Integration tests for plugin combinations

**Tooling:**
- Biome for linting/formatting
- Vitest for testing
- Conventional Commits for messages
- Changesets for versioning

See `.cursorrules` for detailed coding guidelines.

## Anti-Patterns

❌ **Don't:**
- Use classes for plugins (use functions)
- Add runtime dependencies to core package
- Use `any` types in public APIs
- Mutate config after init
- Log sensitive data (values, bodies, auth headers)
- Skip privacy tests for logging code

✅ **Do:**
- Use functional plugins with capability injection
- Keep core dependency-free
- Use strict TypeScript types
- Freeze config after init
- Log only metadata (keys, counts, durations)
- Test privacy guarantees

## Key Design Decisions

**Why functional plugins?**
- Explicit dependencies (no hidden globals)
- Better tree-shaking (dead code elimination)
- No `this` binding issues
- Proven pattern from JSTag3

**Why capability injection?**
- TypeScript intersection types provide compile-time safety
- Plugins only receive capabilities they need
- Clear dependency graph

**Why hold() for capabilities?**
- Enables plugin-to-plugin communication
- Maintains load order requirements
- Type-safe via module augmentation

**Why strict privacy rules?**
- GDPR/CCPA compliance by design
- Never log PII (email, passwords, tokens)
- Only log metadata (keys, counts, durations)

## Related Projects

- **JSTag3** - Internal Lytics SDK (inspiration for patterns)
- **Pathfora JS** - [github.com/lytics/pathforajs](https://github.com/lytics/pathforajs) (current widget SDK)
- **Pathfora-TS** - Future widget SDK built on SDK Kit (Phase 4+)

## Real-World Use Case

**Pathfora-TS** will demonstrate SDK Kit's capabilities:
- Widget system with display conditions
- Lytics tracking integration
- A/B testing framework
- Content recommendations
- All built as composable plugins

## Quick Start for AI Agents

**When implementing a feature:**
1. Check current phase in `specs/` directory
2. Use `spec-implementer` agent for implementation
3. Load relevant phase skill (e.g., `phase-3-plugin-extensibility`)
4. Use `.claude/hooks/quick-verify` after each component
5. Run `pre-commit-validator` agent before committing

**When adding logging to plugins:**
1. Use `plugin-integrator` agent (enters plan mode automatically)
2. Follow `plugin-logging-patterns` skill (privacy rules)
3. Use `incremental-verification` workflow
4. Run `privacy-guard` hook before committing

**When reviewing complex types:**
1. Use `type-reviewer` agent (Opus model)
2. Check for intersection type conflicts
3. Verify module augmentation for held capabilities

**For multi-package changes:**
1. Use `orchestrator` agent (Opus model)
2. Agent delegates to specialized agents
3. Coordinates across core → plugins → testing

See `.claude/README.md` for complete agent documentation and examples.
