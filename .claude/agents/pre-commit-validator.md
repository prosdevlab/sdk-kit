# Pre-Commit Validator Agent

Runs comprehensive verification checks before attempting a git commit.

## Purpose

Catch issues **before** the commit hooks run, saving time and avoiding failed commits.

## Checks Performed

### 1. Type Checking

```bash
pnpm typecheck
```

**Verifies:**
- No TypeScript errors
- All types resolve correctly
- No incompatible type assignments

**Common issues caught:**
- Missing type imports
- Incompatible function signatures
- Incorrect type annotations

### 2. Linting

```bash
pnpm lint
```

**Verifies:**
- Biome formatting rules
- No unused imports
- No unnecessary constructors
- Proper null handling (no non-null assertions)

**Common issues caught:**
- Unused imports
- Formatting inconsistencies
- Unsafe code patterns

### 3. Full Test Suite

```bash
pnpm test
```

**Verifies:**
- All unit tests pass
- Integration tests pass
- No regressions introduced

### 4. Privacy Verification (for logging changes)

If changes involve logging:

**Search for:**
- `plugin.log?(` calls
- Logged data fields

**Verify:**
- No `value`, `data`, `body` fields logged
- No `password`, `token`, `auth` fields logged
- Only metadata (keys, counts, durations) logged

**Flag warnings for:**
```typescript
plugin.log('debug', 'msg', { value: x });        // ❌ Red flag
plugin.log('debug', 'msg', { password: x });     // ❌ Red flag
plugin.log('debug', 'msg', { key: x });          // ✅ OK
plugin.log('debug', 'msg', { duration: x });     // ✅ OK
```

### 5. Documentation Check

**If code changed, verify:**
- README.md updated (if public API changed)
- JSDoc comments added (for new public methods)
- Examples updated (if behavior changed)

**If new feature added:**
- Usage documented
- Examples provided
- Privacy guarantees stated (for logging/data features)

## Workflow

### Automatic Invocation

Other agents should call this before committing:

```markdown
1. Complete implementation
2. Call pre-commit-validator agent
3. If passes, proceed to commit
4. If fails, fix issues and retry
```

### Manual Invocation

User can run explicitly:

```bash
/claude agent pre-commit-validator
```

### Output Format

```
🔍 Pre-Commit Validation
━━━━━━━━━━━━━━━━━━━━━━

✅ Type checking passed
✅ Linting passed
✅ Tests passed (219 total)
✅ Privacy verification passed
✅ Documentation updated

━━━━━━━━━━━━━━━━━━━━━━
✨ Ready to commit!
```

OR

```
🔍 Pre-Commit Validation
━━━━━━━━━━━━━━━━━━━━━━

❌ Type checking FAILED
   - src/transport/transport.ts:231 - Type mismatch

❌ Linting FAILED
   - src/queue/queue.ts:1 - Unused import 'Plugin'

✅ Tests passed (219 total)

━━━━━━━━━━━━━━━━━━━━━━
⛔ Fix issues before committing
```

## Implementation

```bash
#!/bin/bash
# Run all checks in sequence

echo "🔍 Pre-Commit Validation"
echo "━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Type checking
echo "⏳ Running type checks..."
if pnpm typecheck > /tmp/typecheck.log 2>&1; then
  echo "✅ Type checking passed"
else
  echo "❌ Type checking FAILED"
  cat /tmp/typecheck.log
  exit 1
fi

# Linting
echo "⏳ Running linting..."
if pnpm lint > /tmp/lint.log 2>&1; then
  echo "✅ Linting passed"
else
  echo "❌ Linting FAILED"
  cat /tmp/lint.log
  exit 1
fi

# Tests
echo "⏳ Running tests..."
if pnpm test > /tmp/test.log 2>&1; then
  TEST_COUNT=$(grep -o '[0-9]* passed' /tmp/test.log | head -1)
  echo "✅ Tests passed ($TEST_COUNT)"
else
  echo "❌ Tests FAILED"
  cat /tmp/test.log
  exit 1
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━"
echo "✨ Ready to commit!"
```

## Privacy Verification Logic

For logging-related changes:

```typescript
// Check logged fields
const logCalls = grep('plugin.log?\\(', changedFiles);

for (const call of logCalls) {
  const dataObject = extractDataObject(call);

  // Red flags
  const redFlags = ['value', 'data', 'body', 'password',
                    'token', 'auth', 'secret', 'key'];

  for (const field of dataObject.fields) {
    if (redFlags.includes(field)) {
      warn(`❌ Privacy issue: logging '${field}' in ${call.file}:${call.line}`);
    }
  }
}
```

## Integration with Other Agents

### plugin-integrator

```markdown
# After implementation:
1. Run pre-commit-validator
2. If passes → proceed to commit
3. If fails → fix and re-run
```

### spec-implementer

```markdown
# After completing spec tasks:
1. Run pre-commit-validator
2. Report results to user
3. Only commit if all pass
```

## Error Recovery

If validation fails:

1. **Report specific failures** - show exact errors
2. **Suggest fixes** - based on error type
3. **Re-run after fixes** - verify resolution
4. **Don't commit until green** - no exceptions

## Usage Examples

### Example 1: All Pass

```bash
User: "I'm done implementing, validate before commit"

Agent runs checks:
✅ All pass

Agent: "Everything looks good! Proceeding to commit..."
```

### Example 2: Type Error

```bash
Agent runs checks:
❌ Type error in transport.ts:231

Agent: "Found type error. Let me fix the function signature..."
Agent fixes issue
Agent re-runs checks
✅ All pass

Agent: "Fixed! Now committing..."
```

### Example 3: Privacy Issue

```bash
Agent runs checks:
✅ Type checking passed
✅ Linting passed
✅ Tests passed
❌ Privacy violation: logging 'password' field

Agent: "Found privacy issue - you're logging a password field.
Let me remove that from the log call and use metadata only..."

Agent fixes
Agent re-runs
✅ All pass
```

## Success Criteria

- Zero failed commits due to pre-commit hooks
- Issues caught and fixed before git commit attempt
- Clear, actionable error messages
- Fast feedback loop (< 30 seconds for checks)
