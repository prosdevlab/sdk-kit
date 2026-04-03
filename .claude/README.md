# SDK Kit AI Agent System

## Overview

SDK Kit uses a **universal agent architecture** for AI-assisted development. This system provides:

- **6 universal agents** - Reusable process definitions that work across all phases
- **6 skills** - Phase-specific knowledge modules that agents load contextually
- **Functional composition** - Mirrors SDK Kit's plugin architecture (agents = process, skills = knowledge)

## Philosophy

This architecture is inspired by SDK Kit's own functional plugin system:

```
SDK Kit Plugins          AI Agent System
────────────────         ───────────────
Plugin function    →     Agent definition (process)
Capabilities       →     Skills (knowledge)
Injection          →     Contextual loading
Composition        →     Agent coordination
```

**Key insight**: Just as SDK plugins receive capabilities via function parameters, AI agents load skills based on context.

## Directory Structure

```
.claude/
├── README.md                           # This file
├── agents/                             # 8 universal agents
│   ├── spec-implementer.md             # Implements features from specs
│   ├── regression-guardian.md          # Ensures no breaking changes
│   ├── dependency-validator.md         # Validates plugin dependencies
│   ├── type-reviewer.md                # Deep TypeScript review
│   ├── integration-validator.md        # Tests cross-component integration
│   ├── orchestrator.md                 # Coordinates multi-package changes
│   ├── plugin-integrator.md            # Adds features to plugins (NEW)
│   └── pre-commit-validator.md         # Pre-commit verification (NEW)
└── skills/                             # Phase & domain knowledge
    ├── phase-1-core-sdk.md             # Core SDK patterns
    ├── phase-2-essential-plugins.md    # Plugin development patterns
    ├── phase-3-plugin-extensibility.md # Plugin-to-plugin capabilities
    ├── monorepo-patterns.md            # Workspace & build patterns
    ├── testing-patterns.md             # Testing strategies
    ├── typescript-strict.md            # TypeScript strict mode
    ├── plugin-logging-patterns.md      # Logging integration patterns (NEW)
    └── incremental-verification.md     # Test-as-you-go workflow (NEW)

2 directories, 15 files
```

## Universal Agents

Agents are **process definitions** - they describe *how* to do work, not *what* to build.

### 1. spec-implementer

**Purpose**: Implements features from any phase specification

**Model**: Sonnet (cost-effective)

**Skills**: Loads contextually based on working directory
- Always: `monorepo-patterns`, `testing-patterns`, `typescript-strict`
- Contextual: `phase-1-core-sdk`, `phase-2-essential-plugins`, or `phase-3-plugin-extensibility`

**When to use**:
- Implementing a feature from specs/
- Adding new capabilities to core or plugins
- Writing tests for new functionality

**Example**:
```
User: "Implement Phase 3 Task 3.2 (Capability Registry)"

Agent:
1. Detects Phase 3 from task name → loads phase-3-plugin-extensibility skill
2. Reads specs/phase-3-plugin-extensibility/tasks.md
3. Implements hold() and hasCapability() in SDK class
4. Writes tests achieving >90% coverage
5. Validates with pnpm typecheck && pnpm test
```

### 2. regression-guardian

**Purpose**: Ensures no breaking changes to public APIs

**Model**: Sonnet

**Skills**: All phase skills (needs full API knowledge)

**When to use**:
- After implementing new features
- Before creating a PR
- When reviewing type changes

**Example**:
```
User: "Check if my changes break backward compatibility"

Agent:
1. Compares current exports with main branch
2. Detects removed/changed types
3. Checks CHANGELOG for documentation
4. Reports breaking changes with migration guide recommendations
```

### 3. dependency-validator

**Purpose**: Validates plugin dependencies and load order

**Model**: Sonnet

**Skills**: `phase-3-plugin-extensibility`, `monorepo-patterns`

**When to use**:
- After implementing Phase 3 features
- When creating new plugins
- When updating plugin dependencies

**Example**:
```
User: "Validate plugin load order in examples"

Agent:
1. Scans for hold() calls (capability providers)
2. Scans for plugin.log?.() calls (capability consumers)
3. Checks load order in examples/minimal-sdk/index.ts
4. Reports load order violations
```

### 4. type-reviewer

**Purpose**: Deep TypeScript review for complex type systems

**Model**: **Opus** (complex type analysis requires advanced reasoning)

**Skills**: All skills (comprehensive type knowledge)

**When to use**:
- After implementing complex type systems (intersection types, generics)
- When adding module augmentation (Phase 3)
- Before finalizing public API types

**Example**:
```
User: "Review the Extensible interface types"

Agent:
1. Analyzes intersection type composition (Plugin extends ... & Extensible)
2. Checks for property conflicts
3. Validates generic constraints
4. Ensures types are exported correctly
5. Recommends module augmentation for held capabilities
```

### 5. integration-validator

**Purpose**: Tests cross-component integration scenarios

**Model**: Sonnet

**Skills**: All skills (needs full system knowledge)

**When to use**:
- After implementing features
- Before creating changesets
- When validating coverage targets

**Example**:
```
User: "Run integration tests for Phase 3"

Agent:
1. Runs integration tests (plugin combinations, event flow)
2. Checks coverage meets >90% target (Phase 3 requirement)
3. Validates real-world scenarios work
4. Reports coverage gaps
```

### 6. orchestrator

**Purpose**: Coordinates multi-package changes

**Model**: **Opus** (complex coordination requires sophisticated reasoning)

**Skills**: All skills (needs full monorepo knowledge)

**When to use**:
- For large features spanning multiple packages
- When changes affect core → plugins → testing
- When coordinating multiple agents

**Example**:
```
User: "Orchestrate Phase 3 implementation"

Agent:
1. Analyzes impact (3 packages: core, plugins, testing)
2. Determines change sequence (core → plugins → testing)
3. Delegates to spec-implementer (core), type-reviewer, regression-guardian
4. Delegates to spec-implementer (plugins), dependency-validator
5. Delegates to integration-validator (final)
6. Creates changeset for release
```

### 7. plugin-integrator

**Purpose**: Adds features to existing plugins with incremental verification

**Model**: Sonnet

**Skills**: All plugin skills + `plugin-logging-patterns` + `incremental-verification`

**When to use**:
- Adding cross-cutting concerns (logging, metrics, validation)
- Integrating new capabilities into existing plugins
- Multi-plugin changes

**Example**:
```
User: "Add retry metrics to transport plugin"

Agent:
1. **EnterPlanMode** (explores transport.ts retry logic)
2. Plans metric points (preserving privacy)
3. **ExitPlanMode** (gets user approval)
4. Implements in transport.ts
5. Runs `pnpm typecheck` → fixes immediately
6. Adds tests
7. Runs `pnpm test -- transport` → fixes immediately
8. Updates README.md
9. Runs full verification before commit
10. Commits
```

### 8. pre-commit-validator

**Purpose**: Runs comprehensive checks before git commit

**Model**: Sonnet

**Skills**: None (procedural validation)

**When to use**:
- After completing implementation
- Before attempting git commit
- To catch issues pre-commit hooks would catch

**Example**:
```
User: "Validate before committing"

Agent:
✅ Type checking passed
✅ Linting passed
✅ Tests passed (219 total)
✅ Privacy verification passed
✅ Documentation updated

Ready to commit!
```

## Skills

Skills are **knowledge modules** - they contain *what* to build and patterns to follow.

### Phase Skills

#### phase-1-core-sdk

**Content**: Core SDK implementation patterns
- Functional plugin signature
- Five base capabilities (Emitter, Defaulter, Exposer, Namespaced, Requirer)
- Event system with wildcards
- Configuration management
- Types-first implementation approach

**Used by**: All agents working on core package

#### phase-2-essential-plugins

**Content**: Plugin development patterns
- Standard plugin structure (ns → defaults → expose → lifecycle)
- Backend abstraction (storage, transport)
- Browser API integration
- E2E testing with Playwright
- Graceful degradation

**Used by**: Agents working on plugins package

#### phase-3-plugin-extensibility

**Content**: Plugin-to-plugin capabilities
- hold() for providing capabilities
- hasCapability() for dependency checking
- Load order requirements
- Namespace context binding
- Five active risks with mitigations

**Used by**: Agents working on extensibility features

### Universal Skills

#### monorepo-patterns

**Content**: Monorepo structure and build pipeline
- Package hierarchy (core → plugins → testing)
- Workspace dependencies
- Turborepo caching
- Changeset versioning

**Used by**: All agents

#### testing-patterns

**Content**: Testing strategies and tools
- Unit tests (Vitest + jsdom)
- Integration tests
- E2E tests (Playwright)
- Coverage requirements (>80% Phase 1-2, >90% Phase 3+)

**Used by**: All agents

#### typescript-strict

**Content**: TypeScript strict mode requirements
- No `any` in public APIs
- Explicit return types
- Capability composition (intersection types)
- Module augmentation
- JSDoc requirements

**Used by**: All agents

#### plugin-logging-patterns

**Content**: Privacy-safe logging integration best practices
- Privacy rules (never log values/bodies/auth)
- Standard logging points by plugin type
- Log level guidelines
- Testing patterns for privacy
- Documentation templates

**Used by**: plugin-integrator, spec-implementer (when adding logging)

#### incremental-verification

**Content**: Test-as-you-go development workflow
- Test after each component, not at end
- Verification commands by project structure
- Benefits of immediate feedback
- Common pitfalls to avoid

**Used by**: plugin-integrator, spec-implementer (for multi-file changes)

## Usage Examples

### Example 1: Implement a Phase 1 Feature

```
User: "Implement the wildcard event system"

Workflow:
1. spec-implementer loads:
   - phase-1-core-sdk (event patterns)
   - testing-patterns (unit test requirements)
   - typescript-strict (type requirements)

2. Reads specs/phase-1-core-sdk/tasks.md

3. Implements:
   - Wildcard matching in Emitter
   - Tests for 'widget:*' and '*:show' patterns
   - Type definitions

4. Validates:
   - pnpm typecheck (passes)
   - pnpm test (98% coverage)
```

### Example 2: Review Complex Types

```
User: "Review the Plugin intersection type"

Workflow:
1. type-reviewer (Opus) loads all skills

2. Analyzes:
   interface Plugin extends
     Namespaced &
     Emitter &
     Defaulter &
     Exposer &
     Requirer &
     Extensible
   {}

3. Checks:
   - No property conflicts
   - All capabilities exported
   - Type inference works correctly

4. Reports:
   - ✅ Intersection is valid
   - ✅ No conflicts detected
   - ⚠️  Consider module augmentation for held capabilities
```

### Example 3: Validate Dependencies

```
User: "Check plugin load order"

Workflow:
1. dependency-validator loads:
   - phase-3-plugin-extensibility (dependency patterns)

2. Scans:
   - loggingPlugin.hold({ log() {} }) → provides 'log'
   - storagePlugin uses plugin.log?.() → requires 'log'

3. Checks examples/minimal-sdk/index.ts:
   sdk.use(loggingPlugin).use(storagePlugin)

4. Reports:
   - ✅ Load order correct (provider before consumer)
   - ✅ hasCapability() checks in place
   - ✅ READMEs document dependencies
```

### Example 4: Coordinate Multi-Package Change

```
User: "Implement Phase 3 plugin extensibility"

Workflow:
1. orchestrator (Opus) analyzes:
   - Affects: core, plugins, testing (3 packages)
   - Breaking: No (additive only)
   - Sequence: core → plugins → testing

2. Delegates:
   Phase 1: spec-implementer (core) → hold() & hasCapability()
   Phase 2: type-reviewer + regression-guardian (parallel)
   Phase 3: spec-implementer (plugins) → logging plugin
   Phase 4: dependency-validator + integration-validator (parallel)

3. Monitors progress and reports completion

4. Creates changeset:
   - @prosdevlab/sdk-kit: minor
   - @prosdevlab/sdk-kit-plugins: minor
   - @prosdevlab/sdk-kit-testing: patch
```

### Example 5: Add Logging to Plugins

```
User: "Add logging integration to storage, transport, and queue plugins"

Workflow:
1. plugin-integrator **enters plan mode automatically**:
   - Reads existing plugin implementations
   - Identifies logging points (set, get, send, flush)
   - Documents privacy rules (never log values/bodies)
   - Lists files to change and tests to add

2. User approves plan

3. Incremental implementation (storage first):
   - Add plugin.log?() calls to storage.ts
   - Run: pnpm typecheck → fix type issues immediately
   - Add privacy tests to storage.test.ts
   - Run: pnpm test -- storage → ✅ pass
   - Update storage/README.md

4. Repeat for transport and queue (test after each)

5. Pre-commit validation:
   - Runs: pnpm typecheck && pnpm lint && pnpm test
   - ✅ All pass → commits

Result: Zero failed commits, all issues caught early
```

## Integration with Development Workflow

This agent system integrates with SDK Kit's [spec-driven workflow](../WORKFLOW.md):

```
1. Specification Phase
   ↓
2. Planning Phase
   ↓
3. Implementation Phase ← Agents help here
   ├─ spec-implementer: Implements features
   ├─ type-reviewer: Reviews types
   ├─ regression-guardian: Checks compatibility
   ├─ dependency-validator: Validates dependencies
   ├─ integration-validator: Tests integration
   └─ orchestrator: Coordinates complex changes
   ↓
4. Review Phase
   ↓
5. Release Phase
```

## Extending the System

### Adding a New Phase

When Phase 4 arrives:

1. **Create skill**: `.claude/skills/phase-4-feature-name.md`
   - Document patterns
   - Provide code examples
   - Reference spec files

2. **Update agents**: No changes needed!
   - Agents automatically load new skills based on context

3. **Update CLAUDE.md**: Reference new phase

### Adding a New Agent

If a new specialized process is needed:

1. **Create agent**: `.claude/agents/new-agent.md`
   - Define purpose
   - Specify behavior
   - List skills
   - Provide examples

2. **Update README**: Document new agent

3. **Update orchestrator**: Add to delegation options (if applicable)

## Model Strategy

**Opus** (expensive, powerful):
- orchestrator - Complex coordination and impact analysis
- type-reviewer - Sophisticated type system analysis

**Sonnet** (cost-effective, capable):
- spec-implementer - Standard implementation work
- regression-guardian - API compatibility checking
- dependency-validator - Dependency graph analysis
- integration-validator - Test execution and validation

**Rationale**: Use Opus only where advanced reasoning is required, Sonnet for everything else.

## Best Practices

### For Users

1. **Be specific**: "Implement Phase 3 Task 3.2" is better than "add some plugin stuff"
2. **Reference specs**: Agents work best with concrete specifications
3. **Request validation**: Always ask agents to validate their work
4. **Use orchestrator for large changes**: Multi-package work benefits from coordination

### For Agent Development

1. **Keep agents universal**: Agents should work across all phases
2. **Make skills specific**: Skills contain phase-specific knowledge
3. **Document patterns**: Skills should have clear code examples
4. **Update together**: When specs change, update corresponding skills

## Workflow Automation Hooks

In addition to intelligent agents, SDK Kit provides **workflow automation hooks** for fast, deterministic checks during development.

**Location**: `.claude/hooks/`

**Available hooks**:
- **quick-verify** - Fast typecheck + lint + component tests (5s vs 30s full suite)
- **privacy-guard** - Blocks logging of sensitive data (value, password, token, etc.)
- **coverage-check** - Enforces phase coverage requirements (80% Phase 1-2, 90% Phase 3+)
- **smart-test** - Runs only tests affected by your changes

**Usage**:
```bash
# During development
./.claude/hooks/quick-verify   # After editing a component

# Before commit
./.claude/hooks/privacy-guard  # Check for privacy violations
./.claude/hooks/smart-test     # Test affected code

# Before PR
./.claude/hooks/coverage-check # Verify coverage target
```

**Integration with agents**:
- **pre-commit-validator** agent uses these hooks
- **plugin-integrator** agent recommends using quick-verify incrementally

See `.claude/hooks/README.md` for detailed documentation.

## Version History

- **1.1.0** (2025-01-25) - Enhanced plugin development workflow
  - Added `plugin-integrator` agent (plan mode + incremental verification)
  - Added `pre-commit-validator` agent (catch issues before hooks)
  - Added `plugin-logging-patterns` skill (privacy-safe logging)
  - Added `incremental-verification` skill (test-as-you-go)
  - 8 agents total, 8 skills total

- **1.0.0** (2025-01-24) - Initial agent architecture
  - 6 universal agents
  - 6 skills (3 phase-specific, 3 universal)
  - Phase 1 & 2 complete, Phase 3 planned

## Related Documents

- [WORKFLOW.md](../WORKFLOW.md) - Spec-driven development process
- [CLAUDE.md](../CLAUDE.md) - AI assistant context
- [specs/](../specs/) - Phase specifications
- [.cursorrules](../.cursorrules) - Coding conventions
