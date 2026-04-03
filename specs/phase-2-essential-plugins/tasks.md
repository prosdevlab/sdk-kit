# Task Breakdown - Phase 2: Essential Plugins

**Epic:** Phase 2: Essential Plugins Implementation  
**Milestone:** Phase 2: Essential Plugins  
**Total Estimated Time:** 5-6 days

---

## Task Metadata

- **Depends on:** Must complete before starting this task
- **Blocks:** Other tasks waiting for this to complete
- **Estimate:** Time estimate for completion
- **Can run in parallel:** Tasks marked `[P]` can be done simultaneously

Tasks are numbered in dependency order. Within each phase, tasks marked [P] can be executed simultaneously.

---

## Phase 1: Storage Plugin (Foundation)

### Task #1: Implement Storage Plugin

**Depends on:** None  
**Blocks:** Tasks #5 (Queue persistence), #6 (Consent persistence)  
**Estimate:** 1 day  
**Can run in parallel:** No

#### Files to Create
- `packages/plugins/src/storage/index.ts`
- `packages/plugins/src/storage/backends/localStorage.ts`
- `packages/plugins/src/storage/backends/sessionStorage.ts`
- `packages/plugins/src/storage/backends/cookie.ts`
- `packages/plugins/src/storage/backends/memory.ts`
- `packages/plugins/src/storage/storage.test.ts`
- `packages/plugins/src/storage/README.md`

#### Acceptance Criteria
- [ ] All 4 backends implemented (localStorage, sessionStorage, cookie, memory)
- [ ] TTL/expiration support working
- [ ] Namespace support working
- [ ] Cookie options (domain, path, secure, sameSite) working
- [ ] Memory fallback when storage unavailable
- [ ] JSON serialization/deserialization
- [ ] Unit tests >90% coverage
- [ ] E2E tests in real browser
- [ ] README with usage examples

#### Implementation Notes
- See: `specs/phase-2-essential-plugins/plan.md` - Storage Plugin section
- See: `specs/phase-2-essential-plugins/contracts/plugin-types.ts` - StoragePlugin interface

---

## Phase 2: Independent Plugins (Can Run in Parallel)

**All tasks in this phase can run in parallel [P]**

### Task #2: Implement Context Plugin [P]

**Depends on:** None  
**Blocks:** None  
**Estimate:** 1 day  
**Can run in parallel:** Yes (with #3, #4)

#### Files to Create
- `packages/plugins/src/context/index.ts`
- `packages/plugins/src/context/parsers/url.ts`
- `packages/plugins/src/context/parsers/userAgent.ts`
- `packages/plugins/src/context/parsers/screen.ts`
- `packages/plugins/src/context/context.test.ts`
- `packages/plugins/src/context/README.md`

#### Acceptance Criteria
- [ ] URL parsing (path, query, hash)
- [ ] User agent parsing (device, OS, browser)
- [ ] Screen info capture
- [ ] Environment info (timezone, language, etc.)
- [ ] Refresh method to re-capture
- [ ] Unit tests >90% coverage
- [ ] E2E tests for accuracy
- [ ] README with usage examples

#### Implementation Notes
- See: `specs/phase-2-essential-plugins/plan.md` - Context Plugin section
- See: `specs/phase-2-essential-plugins/contracts/plugin-types.ts` - ContextPlugin interface

---

### Task #3: Implement Poll Plugin [P]

**Depends on:** None  
**Blocks:** None  
**Estimate:** 0.5 days  
**Can run in parallel:** Yes (with #2, #4)

#### Files to Create
- `packages/plugins/src/poll/index.ts`
- `packages/plugins/src/poll/poll.test.ts`
- `packages/plugins/src/poll/README.md`

#### Acceptance Criteria
- [ ] Core polling logic with timeout
- [ ] `waitFor(condition, options)` method
- [ ] `element(selector, options)` convenience method
- [ ] `global(path, options)` convenience method
- [ ] Immediate check option
- [ ] Promise-based API
- [ ] Unit tests >90% coverage (with fake timers)
- [ ] E2E tests with real DOM/scripts
- [ ] README with usage examples

#### Implementation Notes
- See: `specs/phase-2-essential-plugins/plan.md` - Poll Plugin section
- See: `specs/phase-2-essential-plugins/contracts/plugin-types.ts` - PollPlugin interface

---

### Task #4: Implement Transport Plugin [P]

**Depends on:** None  
**Blocks:** Task #5 (Queue may use Transport)  
**Estimate:** 1 day  
**Can run in parallel:** Yes (with #2, #3)

#### Files to Create
- `packages/plugins/src/transport/index.ts`
- `packages/plugins/src/transport/transports/fetch.ts`
- `packages/plugins/src/transport/transports/beacon.ts`
- `packages/plugins/src/transport/transports/pixel.ts`
- `packages/plugins/src/transport/transports/xhr.ts`
- `packages/plugins/src/transport/transport.test.ts`
- `packages/plugins/src/transport/README.md`

#### Acceptance Criteria
- [ ] All 4 transports implemented (fetch, beacon, pixel, XHR)
- [ ] Feature detection for each transport
- [ ] Retry logic with exponential backoff
- [ ] Custom headers support
- [ ] Timeout handling
- [ ] beforeSend/afterSend hooks
- [ ] Unit tests >90% coverage (with mocked fetch)
- [ ] E2E tests with real network
- [ ] README with usage examples

#### Implementation Notes
- See: `specs/phase-2-essential-plugins/plan.md` - Transport Plugin section
- See: `specs/phase-2-essential-plugins/contracts/plugin-types.ts` - TransportPlugin interface

---

## Phase 3: Dependent Plugins

### Task #5: Implement Queue Plugin

**Depends on:** Task #1 (Storage - for persistence), Task #4 (Transport - optional)  
**Blocks:** None  
**Estimate:** 1 day  
**Can run in parallel:** No

#### Files to Create
- `packages/plugins/src/queue/index.ts`
- `packages/plugins/src/queue/queue.test.ts`
- `packages/plugins/src/queue/README.md`

#### Acceptance Criteria
- [ ] Add/remove items from queue
- [ ] Batch by size or time interval
- [ ] Auto-flush timer
- [ ] Manual flush method
- [ ] Optional persistence using Storage plugin
- [ ] Retry failed batches
- [ ] Event emission (queue:add, queue:flush, queue:error)
- [ ] Unit tests >90% coverage
- [ ] Integration tests with Storage plugin
- [ ] README with usage examples

#### Implementation Notes
- See: `specs/phase-2-essential-plugins/plan.md` - Queue Plugin section
- See: `specs/phase-2-essential-plugins/contracts/plugin-types.ts` - QueuePlugin interface

---

### Task #6: Implement Consent Plugin

**Depends on:** Task #1 (Storage - for persistence)  
**Blocks:** None  
**Estimate:** 1 day  
**Can run in parallel:** No

#### Files to Create
- `packages/plugins/src/consent/index.ts`
- `packages/plugins/src/consent/platforms/onetrust.ts`
- `packages/plugins/src/consent/platforms/cookiebot.ts`
- `packages/plugins/src/consent/platforms/custom.ts`
- `packages/plugins/src/consent/consent.test.ts`
- `packages/plugins/src/consent/README.md`

#### Acceptance Criteria
- [ ] Track consent status (granted/denied/pending)
- [ ] Consent categories (necessary, analytics, marketing, preferences)
- [ ] OneTrust integration
- [ ] CookieBot integration
- [ ] Custom platform support
- [ ] `waitForConsent()` promise-based API
- [ ] Persistence using Storage plugin
- [ ] Event emission (consent:granted, consent:denied, consent:updated)
- [ ] Unit tests >90% coverage
- [ ] Integration tests with Storage plugin
- [ ] E2E tests with mocked consent platforms
- [ ] README with usage examples

#### Implementation Notes
- See: `specs/phase-2-essential-plugins/plan.md` - Consent Plugin section
- See: `specs/phase-2-essential-plugins/contracts/plugin-types.ts` - ConsentPlugin interface

---

## Phase 4: Package Setup & Exports

### Task #7: Configure Plugins Package

**Depends on:** Tasks #1-6 (all plugins)  
**Blocks:** Task #8 (Integration tests)  
**Estimate:** 0.5 days  
**Can run in parallel:** No

#### Files to Create/Modify
- `packages/plugins/src/index.ts` (barrel export)
- `packages/plugins/package.json` (update exports)
- `packages/plugins/README.md` (package overview)
- `packages/plugins/tsconfig.json` (if needed)

#### Acceptance Criteria
- [ ] All plugins exported from main index
- [ ] Package.json exports configured correctly
- [ ] TypeScript builds without errors
- [ ] Tree-shaking works (test bundle sizes)
- [ ] Package README with overview and links

#### Implementation Notes
```typescript
// packages/plugins/src/index.ts
export { storagePlugin } from './storage';
export { consentPlugin } from './consent';
export { contextPlugin } from './context';
export { pollPlugin } from './poll';
export { queuePlugin } from './queue';
export { transportPlugin } from './transport';

// Re-export types
export type * from './storage';
export type * from './consent';
// ... etc
```

---

## Phase 5: Integration & Documentation

### Task #8: Integration Tests

**Depends on:** Task #7 (Package setup)  
**Blocks:** None  
**Estimate:** 0.5 days  
**Can run in parallel:** Yes (with #9)

#### Files to Create
- `tests/integration/plugins-integration.test.ts`

#### Acceptance Criteria
- [ ] Test Queue + Storage (persistence)
- [ ] Test Queue + Transport (batching)
- [ ] Test Consent + Storage (state persistence)
- [ ] Test multiple plugins in one SDK
- [ ] Test plugin interactions
- [ ] All integration tests passing

#### Implementation Notes
- Similar to `tests/integration/core-integration.test.ts`
- Test real-world scenarios

---

### Task #9: E2E Tests (Playwright) [P]

**Depends on:** Task #7 (Package setup)  
**Blocks:** None  
**Estimate:** 1 day  
**Can run in parallel:** Yes (with #8)

#### Files to Create
- `tests/e2e/storage.spec.ts`
- `tests/e2e/context.spec.ts`
- `tests/e2e/poll.spec.ts`
- `tests/e2e/transport.spec.ts`
- `tests/e2e/consent.spec.ts`
- `playwright.config.ts` (if not exists)

#### Acceptance Criteria
- [ ] Storage: Test localStorage, sessionStorage, cookies in real browser
- [ ] Context: Verify accurate device/browser detection
- [ ] Poll: Test waiting for external scripts
- [ ] Transport: Test real HTTP requests
- [ ] Consent: Test OneTrust/CookieBot integration (mocked)
- [ ] Tests pass in Chrome, Firefox, Safari
- [ ] Playwright config set up

#### Implementation Notes
- Install Playwright: `pnpm add -D @playwright/test`
- Create `playwright.config.ts`
- Run with: `pnpm playwright test`

---

### Task #10: Plugin Development Guide [P]

**Depends on:** Task #7 (Package setup)  
**Blocks:** None  
**Estimate:** 0.5 days  
**Can run in parallel:** Yes (with #8, #9)

#### Files to Create
- `packages/plugins/GUIDE.md`

#### Acceptance Criteria
- [ ] Explain plugin architecture
- [ ] Show how to create a custom plugin
- [ ] Document plugin capabilities
- [ ] Provide complete example
- [ ] Link to Phase 2 plugins as references
- [ ] Explain Tier 1 vs Tier 2 plugins

#### Implementation Notes
- Use Phase 2 plugins as examples
- Show best practices
- Document common patterns

---

### Task #11: Update Example SDK [P]

**Depends on:** Task #7 (Package setup)  
**Blocks:** None  
**Estimate:** 0.5 days  
**Can run in parallel:** Yes (with #8, #9, #10)

#### Files to Modify
- `examples/minimal-sdk/src/index.ts`
- `examples/minimal-sdk/README.md`
- `examples/minimal-sdk/package.json`

#### Acceptance Criteria
- [ ] Add Storage plugin usage
- [ ] Add Context plugin usage
- [ ] Add Queue + Transport example
- [ ] Update README with plugin examples
- [ ] Add package dependency on `@prosdevlab/sdk-kit-plugins`
- [ ] Example builds and runs

#### Implementation Notes
```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { storagePlugin, contextPlugin, queuePlugin } from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK();
sdk.use(storagePlugin);
sdk.use(contextPlugin);
sdk.use(queuePlugin);
sdk.init();

// Use plugins
sdk.storage.set('user', { id: 123 });
const context = sdk.context.get();
sdk.queue.add({ event: 'pageview', context });
```

---

## Progress Tracking

**Phase 1: Foundation**
- [x] Task #1: Storage Plugin ✅ **COMPLETE**

**Phase 2: Independent Plugins**
- [x] Task #2: Context Plugin [P] ✅ **COMPLETE**
- [x] Task #3: Poll Plugin [P] ✅ **COMPLETE**
- [x] Task #4: Transport Plugin [P] ✅ **COMPLETE**

**Phase 3: Dependent Plugins**
- [x] Task #5: Queue Plugin ✅ **COMPLETE**
- [x] Task #6: Consent Plugin ✅ **COMPLETE**

**Phase 4: Package Setup**
- [x] Task #7: Configure Plugins Package ✅ **COMPLETE**

**Phase 5: Integration & Documentation**
- [x] Task #8: Integration Tests [P] ✅ **COMPLETE**
- [x] Task #9: E2E Tests (Playwright) [P] ✅ **COMPLETE**
- [x] Task #10: Plugin Development Guide [P] ✅ **COMPLETE**
- [x] Task #11: Update Example SDK [P] ✅ **COMPLETE**

**Progress:** 11/11 tasks complete (100%) ✅ **PHASE 2 COMPLETE**

---

## Dependency Graph

```
Task #1 (Storage)
  ├─→ Task #5 (Queue)
  └─→ Task #6 (Consent)

Task #2 (Context) [P]
Task #3 (Poll) [P]
Task #4 (Transport) [P]
  └─→ Task #5 (Queue - optional)

Tasks #1-6
  └─→ Task #7 (Package Setup)
        ├─→ Task #8 (Integration Tests) [P]
        ├─→ Task #9 (E2E Tests) [P]
        ├─→ Task #10 (Plugin Guide) [P]
        └─→ Task #11 (Update Example) [P]
```

---

## Milestone Management

1. **Create Milestone:** "Phase 2: Essential Plugins" on GitHub
2. **Create Issues:** One issue per task (use this file as template)
3. **Labels:** `type: feature`, `area: plugins`, `phase: 2`
4. **Assign:** Distribute parallel tasks across team members
5. **Track:** Update checkboxes as tasks complete
6. **Epic:** Keep this file updated as the single source of truth

---

## Notes

- **Parallel Execution:** Tasks #2, #3, #4 can be done simultaneously
- **Dependencies:** Task #1 must complete before #5 and #6
- **Final Phase:** Tasks #8-11 can all run in parallel once #7 is done
- **Total Time:** ~5-6 days with parallel execution, ~9-10 days sequential

