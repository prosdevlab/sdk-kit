# Implementation Plan - Phase 2: Essential Plugins

**Version:** 1.0  
**Last Updated:** December 17, 2025

---

## Implementation Strategy

### Approach

**Plugin-by-Plugin Implementation** - Build, test, and document each plugin independently

**Rationale:**
- Each plugin is self-contained and testable
- Plugins can be developed in parallel
- Early plugins can be used while later ones are in progress
- Incremental value delivery

### Order of Implementation

```
1. Storage → 2. Context → 3. Poll → 4. Queue → 5. Transport → 6. Consent
```

**Why this order?**
- **Storage** - Foundation for other plugins (Queue persistence, Consent storage)
- **Context** - Simple, no dependencies, useful for testing
- **Poll** - Standalone utility, no dependencies
- **Queue** - Depends on Storage (optional persistence)
- **Transport** - Depends on Queue (optional batching)
- **Consent** - Depends on Storage (consent state persistence)

---

## Plugin Implementation Pattern

Each plugin follows this structure:

```typescript
// packages/plugins/src/{plugin}/index.ts
import type { PluginFunction } from '@prosdevlab/sdk-kit';

export const {plugin}Plugin: PluginFunction = (plugin, instance, config) => {
  // 1. Set namespace
  plugin.ns('{plugin}');
  
  // 2. Define defaults
  plugin.defaults({
    {plugin}: { /* default config */ }
  });
  
  // 3. Internal state/logic
  // ...
  
  // 4. Expose public API
  plugin.expose({
    // Public methods
  });
  
  // 5. Lifecycle hooks
  instance.on('sdk:ready', () => {
    // Initialize
  });
  
  instance.on('sdk:destroy', () => {
    // Cleanup
  });
};
```

---

## Detailed Implementation

### 1. Storage Plugin

**Goal:** Universal storage abstraction for cookies, localStorage, and sessionStorage

**Files:**
```
packages/plugins/src/storage/
├── index.ts           # Main plugin
├── backends/
│   ├── localStorage.ts
│   ├── sessionStorage.ts
│   ├── cookie.ts
│   └── memory.ts      # Fallback
├── storage.test.ts
└── README.md
```

**Implementation Steps:**

1. **Create Backend Abstraction**
```typescript
interface StorageBackend {
  get(key: string): string | null;
  set(key: string, value: string, options?: any): void;
  remove(key: string): void;
  clear(): void;
}
```

2. **Implement Each Backend**
- LocalStorage backend (with quota handling)
- SessionStorage backend
- Cookie backend (with all cookie options)
- Memory fallback (when storage unavailable)

3. **Add TTL Support**
- Store expiration timestamp with value
- Check expiration on get()
- Auto-cleanup expired items

4. **Add Namespace Support**
- Prefix all keys with namespace
- Support clearing by namespace

5. **Expose API**
```typescript
plugin.expose({
  storage: {
    set(key, value, options),
    get(key, options),
    remove(key, options),
    clear(options)
  }
});
```

**Testing:**
- Unit tests for each backend
- TTL expiration tests
- Quota exceeded handling
- Fallback behavior
- E2E tests in real browser

**Dependencies:** None  
**Estimate:** 1 day

---

### 2. Context Plugin

**Goal:** Capture page and environment context automatically

**Files:**
```
packages/plugins/src/context/
├── index.ts
├── parsers/
│   ├── url.ts         # Parse URL components
│   ├── userAgent.ts   # Parse UA string
│   └── screen.ts      # Screen info
├── context.test.ts
└── README.md
```

**Implementation Steps:**

1. **URL Parser**
```typescript
function parseURL(url: string) {
  const parsed = new URL(url);
  return {
    url: url,
    path: parsed.pathname,
    query: Object.fromEntries(parsed.searchParams),
    hash: parsed.hash
  };
}
```

2. **User Agent Parser**
- Detect device type (mobile/tablet/desktop)
- Parse OS and version
- Parse browser and version
- Use regex patterns or lightweight UA parser

3. **Screen Info Collector**
```typescript
function getScreenInfo() {
  return {
    width: window.screen.width,
    height: window.screen.height,
    availWidth: window.screen.availWidth,
    availHeight: window.screen.availHeight,
    colorDepth: window.screen.colorDepth,
    pixelRatio: window.devicePixelRatio
  };
}
```

4. **Environment Info**
- Timezone (Intl.DateTimeFormat)
- Language (navigator.language)
- Cookie enabled
- Do Not Track

5. **Expose API**
```typescript
plugin.expose({
  context: {
    get(): Context,
    getPage(): PageContext,
    getDevice(): DeviceContext,
    getScreen(): ScreenContext,
    getEnvironment(): EnvironmentContext,
    refresh(): void
  }
});
```

**Testing:**
- Unit tests for parsers
- Mock window/navigator objects
- E2E tests for accuracy

**Dependencies:** None  
**Estimate:** 1 day

---

### 3. Poll Plugin

**Goal:** Wait for external scripts, DOM elements, or custom conditions

**Files:**
```
packages/plugins/src/poll/
├── index.ts
├── poll.test.ts
└── README.md
```

**Implementation Steps:**

1. **Core Polling Logic**
```typescript
async function poll(
  condition: () => boolean,
  options: PollOptions
): Promise<boolean> {
  const { timeout = 5000, interval = 100, immediate = true } = options;
  const startTime = Date.now();
  
  if (immediate && condition()) return true;
  
  return new Promise((resolve) => {
    const check = setInterval(() => {
      if (condition()) {
        clearInterval(check);
        resolve(true);
      } else if (Date.now() - startTime > timeout) {
        clearInterval(check);
        resolve(false);
      }
    }, interval);
  });
}
```

2. **Convenience Methods**
```typescript
// Wait for DOM element
async element(selector: string, options?: PollOptions) {
  return poll(() => document.querySelector(selector) !== null, options);
}

// Wait for global variable
async global(path: string, options?: PollOptions) {
  return poll(() => {
    const parts = path.split('.');
    let obj = window;
    for (const part of parts) {
      if (!(part in obj)) return false;
      obj = obj[part];
    }
    return obj !== undefined;
  }, options);
}
```

3. **Expose API**
```typescript
plugin.expose({
  poll: {
    waitFor(condition, options),
    element(selector, options),
    global(path, options)
  }
});
```

**Testing:**
- Unit tests with fake timers
- Timeout handling
- Immediate check behavior
- E2E tests with real DOM

**Dependencies:** None  
**Estimate:** 0.5 days

---

### 4. Queue Plugin

**Goal:** Event batching and queuing with automatic flushing

**Files:**
```
packages/plugins/src/queue/
├── index.ts
├── queue.test.ts
└── README.md
```

**Implementation Steps:**

1. **Queue State Management**
```typescript
interface QueueState {
  items: QueueItem[];
  config: QueueConfig;
  flushTimer: number | null;
}
```

2. **Add to Queue**
```typescript
function add(data: unknown): string {
  const item: QueueItem = {
    id: generateId(),
    data,
    timestamp: Date.now(),
    retries: 0
  };
  
  state.items.push(item);
  
  // Auto-flush if size limit reached
  if (state.items.length >= state.config.maxSize) {
    flush();
  }
  
  // Persist if enabled
  if (state.config.persist) {
    persistQueue();
  }
  
  plugin.emit('queue:add', item);
  return item.id;
}
```

3. **Flush Logic**
```typescript
async function flush(): Promise<void> {
  if (state.items.length === 0) return;
  
  const items = [...state.items];
  state.items = [];
  
  plugin.emit('queue:flush', items);
  
  // Clear persisted queue
  if (state.config.persist) {
    clearPersistedQueue();
  }
}
```

4. **Auto-Flush Timer**
```typescript
function startAutoFlush() {
  if (state.flushTimer) return;
  
  state.flushTimer = setInterval(() => {
    if (state.items.length > 0) {
      flush();
    }
  }, state.config.flushInterval);
}
```

5. **Persistence (uses Storage plugin)**
```typescript
function persistQueue() {
  instance.storage?.set('_queue', state.items, {
    backend: 'localStorage'
  });
}
```

6. **Expose API**
```typescript
plugin.expose({
  queue: {
    add(data),
    remove(id),
    flush(),
    clear(),
    size(),
    configure(config)
  }
});
```

**Testing:**
- Unit tests for queue operations
- Auto-flush timing tests
- Persistence tests (with mocked storage)
- Size limits
- Event emission

**Dependencies:** Storage (optional, for persistence)  
**Estimate:** 1 day

---

### 5. Transport Plugin

**Goal:** HTTP transport abstraction (fetch, beacon, pixel)

**Files:**
```
packages/plugins/src/transport/
├── index.ts
├── transports/
│   ├── fetch.ts
│   ├── beacon.ts
│   ├── pixel.ts
│   └── xhr.ts
├── transport.test.ts
└── README.md
```

**Implementation Steps:**

1. **Transport Interface**
```typescript
interface Transport {
  send(request: TransportRequest): Promise<TransportResponse>;
  supports(): boolean; // Feature detection
}
```

2. **Fetch Transport**
```typescript
class FetchTransport implements Transport {
  async send(request: TransportRequest): Promise<TransportResponse> {
    const response = await fetch(request.url, {
      method: request.method || 'POST',
      headers: request.headers,
      body: JSON.stringify(request.data)
    });
    
    return {
      ok: response.ok,
      status: response.status,
      data: await response.json()
    };
  }
  
  supports() {
    return typeof fetch !== 'undefined';
  }
}
```

3. **Beacon Transport**
```typescript
class BeaconTransport implements Transport {
  async send(request: TransportRequest): Promise<TransportResponse> {
    const sent = navigator.sendBeacon(
      request.url,
      JSON.stringify(request.data)
    );
    
    return {
      ok: sent,
      status: sent ? 200 : 0
    };
  }
  
  supports() {
    return typeof navigator.sendBeacon !== 'undefined';
  }
}
```

4. **Pixel Transport**
```typescript
class PixelTransport implements Transport {
  async send(request: TransportRequest): Promise<TransportResponse> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ ok: true, status: 200 });
      img.onerror = () => resolve({ ok: false, status: 0 });
      
      const params = new URLSearchParams(request.data as any);
      img.src = `${request.url}?${params}`;
    });
  }
  
  supports() {
    return typeof Image !== 'undefined';
  }
}
```

5. **Retry Logic**
```typescript
async function sendWithRetry(
  request: TransportRequest
): Promise<TransportResponse> {
  let lastError: Error;
  const maxRetries = request.retries || config.defaultRetries;
  
  for (let i = 0; i <= maxRetries; i++) {
    try {
      const response = await transport.send(request);
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status}`);
    } catch (err) {
      lastError = err as Error;
    }
    
    if (i < maxRetries) {
      await delay(Math.pow(2, i) * 1000); // Exponential backoff
    }
  }
  
  throw lastError;
}
```

6. **Expose API**
```typescript
plugin.expose({
  transport: {
    send(request),
    configure(options)
  }
});
```

**Testing:**
- Unit tests with mocked fetch/beacon
- Retry logic tests
- Transport selection tests
- E2E tests with real network

**Dependencies:** Queue (optional, for batching)  
**Estimate:** 1 day

---

### 6. Consent Plugin

**Goal:** GDPR/CCPA compliance helpers

**Files:**
```
packages/plugins/src/consent/
├── index.ts
├── platforms/
│   ├── onetrust.ts
│   ├── cookiebot.ts
│   └── custom.ts
├── consent.test.ts
└── README.md
```

**Implementation Steps:**

1. **Consent State Management**
```typescript
interface ConsentState {
  [category: string]: ConsentStatus;
}

let state: ConsentState = {
  necessary: 'granted', // Always granted
  analytics: 'pending',
  marketing: 'pending',
  preferences: 'pending'
};
```

2. **Platform Integration**
```typescript
// OneTrust integration
function initOneTrust() {
  if (typeof window.OneTrust === 'undefined') return;
  
  // Read OneTrust consent
  const groups = window.OneTrust.GetDomainData().Groups;
  for (const group of groups) {
    const category = mapOneTrustCategory(group.CustomGroupId);
    state[category] = group.Status === 'active' ? 'granted' : 'denied';
  }
  
  // Listen for changes
  window.OneTrust.OnConsentChanged(() => {
    updateConsentState();
    plugin.emit('consent:updated', state);
  });
}
```

3. **Wait for Consent**
```typescript
async function waitForConsent(
  category: ConsentCategory,
  timeout = 5000
): Promise<boolean> {
  if (state[category] === 'granted') return true;
  if (state[category] === 'denied') return false;
  
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve(false);
    }, timeout);
    
    const unsubscribe = instance.on('consent:granted', (categories) => {
      if (categories.includes(category)) {
        clearTimeout(timer);
        unsubscribe();
        resolve(true);
      }
    });
  });
}
```

4. **Persistence**
```typescript
function persistConsent() {
  instance.storage?.set('_consent', state, {
    backend: 'cookie',
    ttl: 365 * 24 * 60 * 60 // 1 year
  });
}
```

5. **Expose API**
```typescript
plugin.expose({
  consent: {
    isGranted(category),
    isDenied(category),
    isPending(category),
    waitForConsent(category, timeout),
    getState()
  }
});
```

**Testing:**
- Unit tests for consent logic
- Platform integration tests (mocked)
- Persistence tests
- Wait timeout tests

**Dependencies:** Storage (for persistence)  
**Estimate:** 1 day

---

## Testing Strategy

### Unit Tests (Vitest)

Each plugin gets comprehensive unit tests:
- All public methods
- Edge cases and error handling
- Configuration options
- Event emission
- >90% coverage target

### Integration Tests (Vitest)

Test plugins working together:
- Queue + Storage (persistence)
- Queue + Transport (batching)
- Consent + Storage (state persistence)
- Multiple plugins in one SDK

### E2E Tests (Playwright)

Test in real browsers:
- Storage: localStorage, sessionStorage, cookies
- Context: Accurate device/browser detection
- Poll: Wait for external scripts
- Transport: Real HTTP requests
- Consent: OneTrust/CookieBot integration

---

## Definition of Done

- [ ] All 6 plugins implemented
- [ ] Unit tests >90% coverage per plugin
- [ ] Integration tests for plugin interactions
- [ ] E2E tests passing in Chrome, Firefox, Safari
- [ ] Each plugin has README with examples
- [ ] Plugin development guide published
- [ ] Example SDK updated to use plugins
- [ ] TypeScript strict mode passing
- [ ] Biome linting passing
- [ ] Zero external dependencies

---

## Next Steps

After Phase 2 completion:
1. **Phase 3:** Examples & Integration (build optimization, CLI tools)
2. **Phase 4:** Framework Adapters (React, Vue, Svelte)
3. **Tier 2 Plugins:** Company-specific, domain-specific, community plugins

