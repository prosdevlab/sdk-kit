# Phase 3: Risk Register

**Status:** Active  
**Last Updated:** 2026-01-23  
**Related:** [PRD](./prd.md)

---

## Risk Assessment Matrix

| Risk ID | Risk | Impact | Probability | Severity | Status |
|---------|------|--------|-------------|----------|--------|
| R1 | Load order confusion | High | Medium | 🟡 Medium | Active |
| R2 | Prototype pollution | Low | Low | 🟢 Low | Mitigated |
| R3 | Hidden dependencies | Medium | Medium | 🟡 Medium | Active |
| R4 | TypeScript complexity | Low | Medium | 🟢 Low | Mitigated |
| R5 | Community adoption | Medium | Low | 🟢 Low | Monitor |

**Severity Calculation**: Impact × Probability  
**Status**: Active (monitoring), Mitigated (controls in place), Closed (resolved)

---

## R1: Load Order Confusion

### Description
Plugins loaded in wrong order cause runtime errors. Plugin B calls `plugin.log()` but logging plugin loaded after Plugin B.

### Impact
- **User Experience**: Confusing runtime errors for SDK builders
- **Support Burden**: Increased support requests about plugin ordering
- **Adoption**: May discourage complex plugin compositions

**Impact Level**: High

### Probability
Medium - Load order is non-obvious, developers may not read docs carefully

### Mitigation Strategies

#### Prevention (Before Error Occurs)
1. **Documentation**
   - Prominent load order section in README
   - Visual examples in getting started guide
   - Template: "This plugin requires X to be loaded first"
   
2. **Runtime Checks**
   ```typescript
   if (!plugin.hasCapability('log')) {
     console.warn('[storage] Logging plugin not loaded - logs disabled');
   }
   ```

3. **Clear Naming**
   - Plugin functions named clearly (e.g., `loggingPlugin` suggests "load first")
   - Example code always shows correct order

#### Detection (When Error Occurs)
1. **Helpful Error Messages**
   ```typescript
   if (!plugin.hasCapability('log')) {
     throw new Error(
       'Storage plugin requires logging plugin. ' +
       'Load loggingPlugin before storagePlugin: ' +
       'sdk.use(loggingPlugin).use(storagePlugin)'
     );
   }
   ```

2. **SDK Warnings**
   ```typescript
   // In SDK.use()
   if (plugin.log && !this.capabilities.has('log')) {
     console.warn(
       `Plugin "${namespace}" calls plugin.log() but logging not loaded yet. ` +
       `This may cause errors.`
     );
   }
   ```

#### Recovery (After Error Occurs)
1. **Graceful Degradation**
   - Optional chaining: `plugin.log?.()` doesn't throw
   - Plugins work without optional dependencies
   
2. **Clear Documentation Link**
   - Error messages include link to troubleshooting guide
   - FAQ section covers common load order issues

### Future Phase Improvements
- **Phase 4**: Static analyzer warns about load order in CI
- **Phase 5**: SDK validates dependencies at registration time
- **Phase 6**: Automatic load order suggestion tool

### Status
🟡 **Active** - Monitoring during Phase 3 implementation and early adoption

---

## R2: Prototype Pollution

### Description
Adding methods to `Plugin.prototype` could cause naming conflicts or security concerns.

### Impact
- **Functionality**: Two plugins register capability with same name
- **Security**: Malicious plugin overwrites core capabilities
- **Debugging**: Hard to track which plugin added which method

**Impact Level**: Low (unlikely to cause major issues)

### Probability
Low - Capability names are descriptive, conflicts rare in practice

### Mitigation Strategies

#### Prevention
1. **Conflict Warnings**
   ```typescript
   if (this.capabilities.has(name)) {
     console.warn(
       `Capability "${name}" already registered by another plugin. ` +
       `Plugin "${namespace}" is overwriting it.`
     );
   }
   ```

2. **Namespace Conventions**
   - Generic names: `log`, `validate`, `metric` (unlikely to conflict)
   - Avoid overly specific names: `myCompanySpecificThing` (indicates misuse)

3. **Registry Tracking**
   - SDK maintains Map of all registered capabilities
   - Can query what's been registered: `sdk.getCapabilities()`

#### Detection
1. **Runtime Registry**
   ```typescript
   // SDK provides
   sdk.getCapabilities(); // ['log', 'validate', 'metric']
   sdk.getCapabilityOwner('log'); // 'logging' plugin
   ```

2. **TypeScript Validation**
   - Module augmentation shows all capabilities in IDE
   - Conflicts visible at compile time

#### Recovery
- Last plugin to register wins (expected JavaScript behavior)
- Warning logged (developer can investigate)
- Rename capability and re-register if needed

### Status
🟢 **Mitigated** - Warnings in place, conventions documented

---

## R3: Hidden Dependencies

### Description
Plugin code doesn't make dependencies obvious. Calling `plugin.log()` doesn't show that logging plugin is required.

### Impact
- **Maintainability**: Hard to understand what plugins need
- **Debugging**: Runtime errors without clear cause
- **Onboarding**: New developers confused by implicit dependencies

**Impact Level**: Medium

### Probability
Medium - Depends on plugin authors following documentation practices

### Mitigation Strategies

#### Prevention
1. **README Template**
   ```markdown
   ## Dependencies
   
   ### Required
   - `logging` - For debug output
   
   ### Optional
   - `metrics` - For performance tracking
   ```

2. **Explicit Checks**
   ```typescript
   // At top of plugin function
   if (!plugin.hasCapability('log')) {
     throw new Error('Logging required');
   }
   ```

3. **Plugin Linter (Future)**
   - Analyze plugin code
   - Detect `plugin.X()` calls
   - Check if `plugin.hasCapability('X')` exists

#### Detection
1. **Code Review Checklist**
   - Does README list dependencies?
   - Are required capabilities checked?
   - Are optional capabilities safe with `?.`?

2. **Integration Tests**
   - Test plugin without dependencies
   - Verify error messages are clear
   - Verify graceful degradation works

#### Recovery
- Update README with dependencies
- Add runtime checks
- Document in CHANGELOG if breaking change

### Status
🟡 **Active** - Will improve with tooling in Phase 4+

---

## R4: TypeScript Complexity

### Description
Advanced TypeScript patterns (module augmentation, type guards, conditional types) may confuse developers.

### Impact
- **Adoption**: Developers avoid using capabilities due to type confusion
- **Errors**: Incorrect type usage leads to runtime errors
- **Support**: Increased questions about TypeScript

**Impact Level**: Low (doesn't break functionality, just DX)

### Probability
Medium - Many developers struggle with advanced TypeScript

### Mitigation Strategies

#### Prevention
1. **Progressive Disclosure**
   - Simple pattern in README (module augmentation + optional chaining)
   - Advanced patterns in separate "TypeScript Patterns" doc
   - Examples for common use cases

2. **Copy-Paste Templates**
   ```typescript
   // Copy this pattern for new plugins
   declare module '@prosdevlab/sdk-kit' {
     interface Plugin {
       myCapability?(arg: string): void;
     }
   }
   ```

3. **Generated Types (Future)**
   - CLI generates module augmentation from plugin code
   - No manual TypeScript needed

#### Detection
- GitHub issues mentioning TypeScript confusion
- Questions in Discord/Slack about types
- Feedback from early adopters

#### Recovery
- Update documentation with clearer examples
- Add video tutorial showing TypeScript patterns
- Provide utility types for common cases

### Status
🟢 **Mitigated** - Documentation strategy in place

---

## R5: Community Adoption

### Description
Community doesn't adopt `hold()` pattern, continues duplicating code or finds workarounds.

### Impact
- **Ecosystem**: Fragmented plugin patterns
- **Value**: Phase 3 investment doesn't solve real problems
- **Maintenance**: Need to support multiple patterns

**Impact Level**: Medium

### Probability
Low - Clear need based on real pain points (logging duplication)

### Mitigation Strategies

#### Prevention
1. **Official Plugins Lead by Example**
   - Storage, transport, queue use logging
   - Show best practices in real code

2. **Clear Value Proposition**
   - Before/after comparison in docs
   - Highlight code reduction (DRY)
   - Performance benefits (shared utilities)

3. **Low Friction**
   - Simple API (`hold()`, `hasCapability()`)
   - Works without TypeScript
   - Backward compatible

#### Detection
- Monitor plugin ecosystem (GitHub, npm)
- Count how many third-party plugins use `hold()`
- Survey users about plugin development experience

#### Recovery
- Identify barriers to adoption (docs, complexity, missing features)
- Add missing capabilities based on feedback
- Create migration guides for common patterns

### Status
🟢 **Monitor** - Will track post-launch

---

## Risk Triggers & Monitoring

### When to Escalate
- **R1 Load Order**: >10% of support requests about load order
- **R2 Prototype Pollution**: Any security issue reported
- **R3 Hidden Dependencies**: Plugin authors not documenting dependencies
- **R4 TypeScript**: >20% of issues mention TypeScript confusion
- **R5 Adoption**: <30% of official plugins using `hold()` after 3 months

### Review Cadence
- **Weekly**: During Phase 3 implementation
- **Monthly**: First 3 months after release
- **Quarterly**: Ongoing monitoring

### Next Review
**2026-02-23** (1 month after Phase 3 complete)

---

## Closed Risks

None yet - Phase 3 in planning.

---

## Related
- [PRD](./prd.md) - Product requirements
- [Decisions](./decisions.md) - Key decisions and rationale
- [Spec](./spec.md) - Technical specification
