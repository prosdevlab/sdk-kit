# Phase 2: Essential Plugins

**Status:** Planning  
**Target Start:** December 17, 2025  
**Estimated Duration:** 2-3 days

---

## Overview

Build essential, reusable plugins that provide common SDK functionality. These plugins demonstrate best practices for plugin development and provide immediate value for SDK consumers building on top of SDK Kit.

## Goals

### Primary Goals

Build **Tier 1 plugins** - Generic, battle-tested plugins that most SDKs need (living in `@lytics/sdk-kit-plugins`):

1. **Storage Plugin** - Browser storage abstraction (cookies, localStorage, sessionStorage)
2. **Consent Plugin** - GDPR/CCPA compliance helpers
3. **Page Context Plugin** - Capture URL, referrer, device info
4. **Poll Plugin** - Wait for external scripts/conditions
5. **Queue Plugin** - Event batching and queuing
6. **Transport Plugin** - HTTP transport (fetch, beacon, pixel)

### Success Criteria
- [ ] All 6 essential plugins implemented and tested
- [ ] Each plugin has >90% test coverage
- [ ] Browser E2E tests validate real-world usage
- [ ] Plugin development guide published
- [ ] Example SDK uses multiple plugins together

**Note:** These are Tier 1 (monorepo) plugins. Tier 2 (custom/community) plugins will be separate npm packages.

---

## Architecture

### Plugin Package Structure

```
@lytics/sdk-kit-plugins
├── storage/
│   ├── index.ts          # Storage plugin
│   ├── storage.test.ts   # Unit tests
│   └── README.md         # Plugin docs
├── consent/
│   ├── index.ts
│   ├── consent.test.ts
│   └── README.md
├── context/
│   ├── index.ts
│   ├── context.test.ts
│   └── README.md
├── poll/
│   ├── index.ts
│   ├── poll.test.ts
│   └── README.md
├── queue/
│   ├── index.ts
│   ├── queue.test.ts
│   └── README.md
├── transport/
│   ├── index.ts
│   ├── transport.test.ts
│   └── README.md
└── index.ts              # Barrel export
```

### Plugin Design Principles

1. **Browser-First** - Plugins target browser environments (Node.js compat where possible)
2. **Generic & Reusable** - Not Lytics-specific, usable by any SDK
3. **Type-Safe** - Full TypeScript with exported types
4. **Well-Tested** - >90% coverage, E2E tests for browser features
5. **Documented** - Each plugin has usage examples and API docs

---

## Tier 1 Plugins (Generic, Battle-Tested)

### 1. Storage Plugin

**Purpose:** Universal storage abstraction for cookies, localStorage, and sessionStorage.

**Features:**
- Multi-backend (cookies, localStorage, sessionStorage)
- Namespace support
- TTL/expiration
- Memory fallback when unavailable
- JSON serialization
- Cookie options (domain, path, secure, sameSite)

**API:**
```typescript
sdk.storage.set('key', value, { 
  backend: 'localStorage', 
  ttl: 3600 
});
sdk.storage.get('key', { backend: 'cookie' });
sdk.storage.remove('key');
sdk.storage.clear();
```

**Inspiration:** Common storage abstraction patterns

---

### 2. Consent Plugin

**Purpose:** GDPR/CCPA compliance helpers for managing user consent.

**Features:**
- Track consent status (granted/denied/pending)
- Consent categories (analytics, marketing, etc.)
- Integration with consent platforms (OneTrust, CookieBot, etc.)
- Wait for consent before initialization
- Event emission on consent change

**API:**
```typescript
sdk.consent.isGranted('analytics'); // true/false
sdk.consent.waitForConsent('marketing').then(() => {
  // Load marketing pixels
});
sdk.on('consent:granted', (categories) => { });
```

**Inspiration:** Common GDPR compliance patterns

---

### 3. Page Context Plugin

**Purpose:** Capture page and environment context automatically.

**Features:**
- URL (full, path, query params, hash)
- Referrer
- User agent parsing (device, OS, browser)
- Screen resolution
- Timezone
- Language
- Auto-capture or on-demand

**API:**
```typescript
const context = sdk.context.get();
// {
//   url: 'https://example.com/page?foo=bar',
//   path: '/page',
//   query: { foo: 'bar' },
//   referrer: 'https://google.com',
//   device: { type: 'desktop', os: 'MacOS' },
//   screen: { width: 1920, height: 1080 }
// }
```

**Inspiration:** Standard analytics context capture

---

### 4. Poll Plugin

**Purpose:** Wait for external scripts, DOM elements, or custom conditions.

**Features:**
- Poll for global variables (e.g., wait for jQuery)
- Poll for DOM elements
- Poll for custom conditions
- Timeout support
- Promise-based API

**API:**
```typescript
await sdk.poll.waitFor(() => window.jQuery !== undefined, {
  timeout: 5000,
  interval: 100
});

await sdk.poll.element('#my-div');
```

**Inspiration:** Common polling utility patterns

---

### 5. Queue Plugin

**Purpose:** Event batching and queuing with automatic flushing.

**Features:**
- Queue events in memory
- Batch by size or time interval
- Automatic flush
- Manual flush
- Persistence (optional, uses storage plugin)
- Retry failed batches

**API:**
```typescript
sdk.queue.add({ event: 'pageview', url: '/home' });
sdk.queue.flush(); // Send immediately
sdk.queue.configure({
  maxSize: 10,
  flushInterval: 5000
});
```

**Inspiration:** Event batching and queuing patterns

---

### 6. Transport Plugin

**Purpose:** HTTP transport abstraction (fetch, beacon, pixel).

**Features:**
- Multiple transports (fetch, beacon, image pixel, XHR)
- Automatic transport selection (beacon for unload, fetch otherwise)
- Retry logic
- Request queuing
- Custom headers
- CORS support

**API:**
```typescript
sdk.transport.send({
  url: 'https://api.example.com/events',
  method: 'POST',
  data: { event: 'click' },
  transport: 'beacon' // or 'fetch', 'pixel', 'xhr'
});
```

**Inspiration:** HTTP transport abstraction patterns

---

## Scope

### In Scope (Phase 2) - Tier 1 Plugins

**6 Essential Plugins (in monorepo):**
- Storage (cookies, localStorage, sessionStorage)
- Consent (GDPR/CCPA helpers)
- Page Context (URL, referrer, device)
- Poll (wait for scripts/conditions)
- Queue (event batching)
- Transport (HTTP transports)

**Testing & Documentation:**
- Unit Tests: >90% coverage per plugin
- Browser E2E Tests: Playwright for browser features
- Plugin Documentation: README for each plugin
- Example Integration: Updated minimal-sdk
- Plugin Development Guide: How to build custom plugins

### Out of Scope (Future Phases)

**Tier 2 - Custom/Community Plugins (separate npm packages):**
- Company-specific integrations
- Domain-specific features (widgets, A/B testing, recommendations)
- Third-party service integrations (analytics, CRM, etc.)
- Custom business logic

**Other Future Work:**
- Framework adapters (React, Vue, Svelte)
- Plugin marketplace/registry
- Visual plugin builder

**Why Tier 1 vs Tier 2?**
- **Tier 1** = Generic, universally useful, maintained by SDK Kit team
- **Tier 2** = Domain-specific, built by consumers of SDK Kit

---

## Technical Details

### Browser Compatibility

Target modern browsers with graceful degradation:
- Chrome/Edge 90+
- Firefox 88+
- Safari 14+

### Dependencies

- **Core:** `@lytics/sdk-kit` (workspace dependency)
- **External:** None (keep plugins zero-dependency)
- **Dev:** Vitest, Playwright, TypeScript

### Testing Strategy

**Unit Tests (Vitest):**
- Test plugin logic in isolation
- Mock browser APIs (localStorage, fetch, etc.)
- Test error handling and edge cases

**Integration Tests (Vitest):**
- Test plugins working together
- Test plugin + SDK interactions

**E2E Tests (Playwright):**
- Test in real browsers
- Test storage persistence (cookies, localStorage)
- Test network requests (fetch, beacon)
- Test consent platform integration
- Test context capture accuracy
- Test poll for external scripts

---

## Success Metrics

### Code Quality
- [ ] >90% test coverage per plugin
- [ ] TypeScript strict mode passing
- [ ] Biome linting passing
- [ ] Zero external dependencies

### Documentation
- [ ] Each plugin has README with examples
- [ ] Plugin development guide published
- [ ] API reference (JSDoc)

### Functionality
- [ ] All plugins work in Chrome, Firefox, Safari
- [ ] Storage plugin handles quota exceeded and cookie limits
- [ ] Consent plugin integrates with major consent platforms
- [ ] Context plugin captures accurate device/browser info
- [ ] Poll plugin handles timeouts gracefully
- [ ] Queue plugin batches and persists correctly
- [ ] Transport plugin retries failed requests

---

## Non-Functional Requirements

### Performance
- Storage operations < 1ms
- Context capture < 10ms
- Poll checks don't block main thread
- Queue batching reduces network calls

### Reliability
- Storage fallback when quota exceeded
- Transport retry on network failure
- Graceful degradation when APIs unavailable
- Poll timeouts prevent infinite loops

### Security
- No XSS vulnerabilities in storage/cookies
- Validate consent platform integrations
- Sanitize user agent strings
- CORS-compliant transport requests

---

## Dependencies

**Phase 1 (Complete):**
- Core SDK ✅
- Plugin system ✅
- Testing infrastructure ✅

**External:**
- None

---

## Risks & Mitigation

### Risk: Browser API Availability
**Impact:** Storage/tracking may not work in all environments  
**Mitigation:** Provide memory fallbacks, feature detection

### Risk: Plugin Complexity
**Impact:** Plugins become too specific or coupled  
**Mitigation:** Keep plugins generic, document extension patterns

### Risk: Testing Browser Features
**Impact:** Hard to test localStorage, network in unit tests  
**Mitigation:** Use Playwright for E2E, mock in unit tests

---

## References

- [ROADMAP.md](../../ROADMAP.md) - Project roadmap
- [specs/phase-1-core-sdk/](../phase-1-core-sdk/) - Core SDK implementation
- [WORKFLOW.md](../../WORKFLOW.md) - Development workflow

---

## Sign-off

- [ ] Architecture reviewed
- [ ] Tasks broken down
- [ ] Dependencies identified
- [ ] Ready for implementation

**Approved by:** TBD  
**Date:** TBD

