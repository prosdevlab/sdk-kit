# Claude Hooks

Workflow automation scripts for SDK Kit development.

## Available Hooks

### 1. quick-verify ⚡

**Purpose:** Fast verification for current package - runs typecheck, lint, and relevant tests

**When to use:**
- After editing a plugin/component
- Before moving to next component
- During incremental development

**What it does:**
1. Auto-detects which package/component changed
2. Runs typecheck for that package only
3. Lints changed files
4. Runs tests for that component only (not all 219 tests)

**Usage:**
```bash
./.claude/hooks/quick-verify
```

**Example output:**
```
🔍 Quick Verify
━━━━━━━━━━━━━━━━━━━━━━

Package: @prosdevlab/sdk-kit-plugins
Component: storage

⏳ Type checking @prosdevlab/sdk-kit-plugins...
✅ Type checking passed

⏳ Linting changed files...
✅ Linting passed

⏳ Running storage tests...
✅ Tests passed (42 passed)

━━━━━━━━━━━━━━━━━━━━━━
✨ Quick verify complete!
```

**Time saved:** ~20 seconds vs running all tests

---

### 2. privacy-guard 🔒

**Purpose:** Checks for privacy violations in logging code

**When to use:**
- Before committing logging changes
- After adding `plugin.log()` calls
- As pre-commit safety check

**What it does:**
1. Scans changed files for `plugin.log()` calls
2. Detects red flag patterns (value, password, token, etc.)
3. Checks for privacy tests in test files
4. Blocks commit if violations found

**Usage:**
```bash
./.claude/hooks/privacy-guard
```

**Blocks these patterns:**
```typescript
// ❌ Will fail privacy-guard
plugin.log('debug', 'Setting', { value: userData });
plugin.log('debug', 'Request', { body: request.body });
plugin.log('debug', 'Auth', { password: pwd, token: tok });

// ✅ Will pass privacy-guard
plugin.log('debug', 'Setting', { key: 'user:123', backend: 'localStorage' });
plugin.log('debug', 'Request', { method: 'POST', statusCode: 200 });
plugin.log('debug', 'Auth', { duration: 150 });
```

**Example output (violation):**
```
🔒 Privacy Guard
━━━━━━━━━━━━━━━━━━━━━━

Checking files with logging:
  - packages/plugins/src/storage/storage.ts

⚠️  PRIVACY VIOLATIONS DETECTED

File: packages/plugins/src/storage/storage.ts
  Line 45: plugin.log('debug', 'Setting value', { value: data });
  Logging 'value:' is forbidden

━━━━━━━━━━━━━━━━━━━━━━
❌ Privacy guard failed

Privacy Rules:
  ❌ NEVER LOG: value, data, body, password, token, auth, secret, email, PII
  ✅ ONLY LOG: key, count, duration, statusCode, backend, method, url
```

---

### 3. coverage-check 📊

**Purpose:** Verifies coverage meets phase requirements

**When to use:**
- Before creating PR
- After completing implementation
- To verify phase requirements

**What it does:**
1. Auto-detects phase from branch name
2. Sets coverage target (80% for Phase 1-2, 90% for Phase 3+)
3. Runs full test suite with coverage
4. Fails if coverage below target

**Usage:**
```bash
./.claude/hooks/coverage-check
```

**Phase detection:**
- `feat/phase-1-*` → 80% target
- `feat/phase-2-*` → 80% target
- `feat/phase-3-*` → 90% target
- `main` → 80% default

**Example output:**
```
📊 Coverage Check
━━━━━━━━━━━━━━━━━━━━━━

Target: 90% (Phase 3+)

⏳ Running tests with coverage...

[test output]

Actual Coverage: 95.23%

✅ Coverage 95.23% ≥ 90% (+5.23%)

Coverage breakdown:
File                          | % Stmts | % Branch | % Funcs | % Lines
------------------------------|---------|----------|---------|--------
All files                     |   95.23 |    92.15 |   97.45 |   95.23
```

---

### 4. smart-test 🧪

**Purpose:** Runs only affected tests based on changes

**When to use:**
- During development (faster than full suite)
- To test specific changes
- Before running full suite

**What it does:**
1. Detects which files changed
2. Identifies affected packages and components
3. Runs only tests for those packages/components
4. Offers to run full suite after

**Usage:**
```bash
./.claude/hooks/smart-test
```

**Example output:**
```
🧪 Smart Test
━━━━━━━━━━━━━━━━━━━━━━

Affected packages:
  - @prosdevlab/sdk-kit-plugins

Affected components:
  - storage
  - transport

━━━━━━━━━━━━━━━━━━━━━━

⏳ Testing storage plugin...
✅ storage: 42 passed

⏳ Testing transport plugin...
✅ transport: 38 passed

━━━━━━━━━━━━━━━━━━━━━━
✨ All affected tests passed!

Note: Only affected tests were run.
To run full test suite: pnpm test
```

**Time saved:** ~25 seconds when testing 2-3 plugins instead of all

---

## Quick Reference

| Hook | Use Case | Time |
|------|----------|------|
| quick-verify | After editing a component | 5s |
| privacy-guard | Before committing logging code | 2s |
| coverage-check | Before creating PR | 30s |
| smart-test | Test only what changed | 10s |

## Recommended Workflow

### Incremental Development

```bash
# 1. Edit storage.ts
vim packages/plugins/src/storage/storage.ts

# 2. Quick verify (types + storage tests only)
./.claude/hooks/quick-verify

# 3. Edit transport.ts
vim packages/plugins/src/transport/transport.ts

# 4. Quick verify again
./.claude/hooks/quick-verify

# 5. Before commit
./.claude/hooks/privacy-guard
./.claude/hooks/smart-test
```

### Pre-Commit Checklist

```bash
# Run all verification
./.claude/hooks/privacy-guard  # Check privacy
./.claude/hooks/smart-test     # Test affected code
./.claude/hooks/coverage-check # Verify coverage target

# Then commit
git commit -m "feat(plugins): add feature"
```

### Aliases (Optional)

Add to your `~/.bashrc` or `~/.zshrc`:

```bash
alias qv="./claude/hooks/quick-verify"
alias pg="./.claude/hooks/privacy-guard"
alias cc="./.claude/hooks/coverage-check"
alias st="./.claude/hooks/smart-test"
```

Then use:
```bash
qv   # quick-verify
pg   # privacy-guard
cc   # coverage-check
st   # smart-test
```

## Integration with Git Hooks

To run automatically on git commit, add to `.husky/pre-commit`:

```bash
#!/usr/bin/env sh
. "$(dirname -- "$0")/_/husky.sh"

# Run privacy guard for logging code
./.claude/hooks/privacy-guard

# Existing checks
pnpm typecheck
pnpm lint
```

## Integration with Pre-Commit Validator Agent

The **pre-commit-validator** agent (`.claude/agents/pre-commit-validator.md`) uses these hooks:

```markdown
Agent workflow:
1. Run: ./.claude/hooks/privacy-guard
2. Run: pnpm typecheck
3. Run: pnpm lint
4. Run: pnpm test
5. Run: ./.claude/hooks/coverage-check
6. Report results
```

## Troubleshooting

### Hook won't run

```bash
# Make executable
chmod +x .claude/hooks/*
```

### False positive in privacy-guard

```typescript
// If you legitimately need to log a field with a red flag name,
// rename it:
const storageKey = item.key;  // not "value"
plugin.log('debug', 'Item', { storageKey });
```

### Coverage check fails on wrong branch

```bash
# Check current branch
git branch --show-current

# If on wrong branch:
git checkout -b feat/phase-3-my-feature
```

## See Also

- [Agent System](./../README.md) - AI agents for intelligent assistance
- [Pre-Commit Validator](../agents/pre-commit-validator.md) - Agent using these hooks
- [Plugin Integrator](../agents/plugin-integrator.md) - Agent for plugin development
- [Incremental Verification](../skills/incremental-verification.md) - Test-as-you-go pattern
