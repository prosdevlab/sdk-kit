# Incremental Verification Pattern

Test after each logical unit of work, not just at the end.

## Problem

Traditional approach:
```
1. Implement feature in plugin A
2. Implement feature in plugin B
3. Implement feature in plugin C
4. Run all tests
5. ❌ 15 failures across 3 plugins
6. Debug for 30 minutes trying to figure out which change broke what
```

## Solution

Incremental approach:
```
1. Implement feature in plugin A
2. Run typecheck → fix immediately
3. Run lint → fix immediately
4. Run tests for plugin A → fix immediately
5. ✅ Plugin A working

6. Implement feature in plugin B
7. Run typecheck → fix immediately
8. Run lint → fix immediately
9. Run tests for plugin B → fix immediately
10. ✅ Plugin B working

11. Implement feature in plugin C
12. Run typecheck → fix immediately
13. Run lint → fix immediately
14. Run tests for plugin C → fix immediately
15. ✅ Plugin C working

16. Run full test suite → ✅ all pass first try
```

## When to Use

**Always use for:**
- Multi-file changes
- Multi-plugin changes
- Refactoring
- Adding cross-cutting features (logging, metrics, validation)
- Any change affecting > 2 files

**Can skip for:**
- Single file changes
- Documentation-only changes
- Comment additions

## Verification Commands

### After each file/component edit:

```bash
# 1. Type check just the package
pnpm -F "@prosdevlab/sdk-kit-plugins" typecheck

# 2. Lint just the changed files
pnpm biome check packages/plugins/src/storage/storage.ts

# 3. Test just the changed component
pnpm test -- storage
```

### Before moving to next component:

All three must pass ✅

## Pattern by Project Structure

### SDK Kit Plugins

```bash
# Working on storage plugin
1. Edit: packages/plugins/src/storage/storage.ts
2. Run: pnpm -F "@prosdevlab/sdk-kit-plugins" typecheck
3. Run: pnpm test -- storage
4. ✅ Pass → move to next plugin

# Working on transport plugin
5. Edit: packages/plugins/src/transport/transport.ts
6. Run: pnpm -F "@prosdevlab/sdk-kit-plugins" typecheck
7. Run: pnpm test -- transport
8. ✅ Pass → move to next plugin

# Working on queue plugin
9. Edit: packages/plugins/src/queue/queue.ts
10. Run: pnpm -F "@prosdevlab/sdk-kit-plugins" typecheck
11. Run: pnpm test -- queue
12. ✅ Pass → done with implementation

# Final verification
13. Run: pnpm typecheck (all packages)
14. Run: pnpm lint
15. Run: pnpm test (all tests)
16. ✅ All pass → commit
```

## Benefits

### 1. Immediate Feedback
Know exactly what broke, when, and why.

**Traditional:**
```
Changed 10 files
Run tests
❌ 15 failures
"Which change caused this? Let me review all 10 files..."
```

**Incremental:**
```
Changed file A
Run tests
❌ 1 failure
"This file caused this. Fix it now."
```

### 2. Smaller Context Window
Fix issues while the change is fresh in your mind.

### 3. Less Debugging
- Traditional: 30 minutes debugging across 10 files
- Incremental: 3 minutes × 10 times = 30 minutes, but more focused

### 4. No Accumulation
Don't build technical debt. Fix issues immediately.

### 5. Confidence
Know each piece works before moving forward.

## Example: Adding Logging to 3 Plugins

### ❌ Without Incremental Verification

```typescript
// Change storage.ts
plugin.log?.('debug', 'Setting value', { key, backend, ttl });

// Change transport.ts
plugin.log?.('debug', 'Sending request', { method, url, transport });

// Change queue.ts
plugin.log?.('debug', 'Item added', { queueSize });

// Run tests
❌ Type error in transport.ts:231
❌ Unused import in queue.ts:1
❌ Non-null assertion in storage.test.ts:187

// Now I need to context-switch between 3 plugins to fix
// Easy to make mistakes
```

### ✅ With Incremental Verification

```typescript
// Change storage.ts
plugin.log?.('debug', 'Setting value', { key, backend, ttl });

// Run checks
pnpm test -- storage
✅ Pass

// Change transport.ts
plugin.log?.('debug', 'Sending request', { method, url, transport });

// Run checks
pnpm -F "@prosdevlab/sdk-kit-plugins" typecheck
❌ Type error in transport.ts:231

// Fix immediately (still in context)
// Fix function signature

// Re-run
✅ Pass

// Change queue.ts
plugin.log?.('debug', 'Item added', { queueSize });

// Run checks
pnpm test -- queue
❌ Unused import in queue.ts:1

// Fix immediately
// Remove unused import

// Re-run
✅ Pass

// All done, run full suite
pnpm test
✅ 219 tests pass first try
```

## Integration with Agents

### plugin-integrator workflow

```markdown
For each plugin in [storage, transport, queue]:
  1. Read current implementation
  2. Add feature
  3. Run typecheck ← INCREMENTAL
  4. Fix any errors
  5. Add tests
  6. Run tests for THIS plugin only ← INCREMENTAL
  7. Fix any failures
  8. ✅ Move to next plugin

After all plugins:
  9. Run full test suite ← FINAL VERIFICATION
  10. Commit
```

### spec-implementer workflow

```markdown
For each task in spec:
  1. Implement task
  2. Run verification for changed files ← INCREMENTAL
  3. Fix issues
  4. ✅ Move to next task

After all tasks:
  5. Run full verification ← FINAL
  6. Commit
```

## Commands Cheat Sheet

```bash
# Type check single package
pnpm -F "@prosdevlab/sdk-kit" typecheck          # Core
pnpm -F "@prosdevlab/sdk-kit-plugins" typecheck  # Plugins

# Lint specific files
pnpm biome check path/to/file.ts
pnpm biome check --write path/to/file.ts  # Auto-fix

# Test specific component
pnpm test -- storage      # Storage plugin
pnpm test -- transport    # Transport plugin
pnpm test -- queue        # Queue plugin
pnpm test -- logging      # Logging plugin

# Full verification (before commit)
pnpm typecheck  # All packages
pnpm lint       # All files
pnpm test       # All tests
```

## Common Pitfalls

### ❌ Skipping verification "just this once"

```
"This change is small, I'll skip testing..."
→ Breaks 5 tests
→ 20 minutes debugging
```

**Always verify, even for "small" changes.**

### ❌ Running full suite after each change

```
Edit file A → pnpm test (all 219 tests) → 30 seconds
Edit file B → pnpm test (all 219 tests) → 30 seconds
Edit file C → pnpm test (all 219 tests) → 30 seconds
Total: 90 seconds of waiting
```

**Run targeted tests during development, full suite before commit:**

```
Edit file A → pnpm test -- componentA → 2 seconds
Edit file B → pnpm test -- componentB → 2 seconds
Edit file C → pnpm test -- componentC → 2 seconds
Final: pnpm test (all) → 30 seconds
Total: 36 seconds
```

### ❌ Accumulating multiple issues

```
Change A → error (ignore for now)
Change B → error (ignore for now)
Change C → error (ignore for now)

Now have 3 errors to debug simultaneously
```

**Fix each error immediately before moving forward.**

## Success Criteria

- ✅ Each component verified independently
- ✅ Issues fixed immediately (< 5 minutes after creation)
- ✅ Full test suite passes on first try
- ✅ Commit succeeds on first try
- ✅ No "I'll fix it later" technical debt

## Summary

**Golden Rule:** Test after each logical change, not after all changes.

**Pattern:**
1. Make change
2. Verify change
3. Fix issues immediately
4. Move to next change

**Benefit:** Fast, focused debugging instead of complex multi-file troubleshooting.
