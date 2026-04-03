# Transport Plugin

HTTP transport abstraction for sending data to servers with multiple transport methods, automatic fallback, retry logic, and error handling.

## Features

- ✅ **4 Transport Methods**: fetch, sendBeacon, XMLHttpRequest, pixel
- ✅ **Automatic Transport Selection**: Right tool for the job
- ✅ **Retry Logic**: Exponential backoff (1s, 2s, 4s, 8s)
- ✅ **Request/Response Hooks**: beforeSend, afterSend
- ✅ **Event Emission**: transport:send, transport:success, transport:error
- ✅ **Timeout Handling**: AbortController for fetch
- ✅ **Smart Retry**: Don't retry 4xx errors
- ✅ **Page Unload Detection**: Automatic beacon selection

## Installation

The Transport Plugin is part of `@prosdevlab/sdk-kit-plugins`:

```bash
npm install @prosdevlab/sdk-kit @prosdevlab/sdk-kit-plugins
```

## Usage

### Basic Usage

```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { transportPlugin } from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK();
sdk.use(transportPlugin);
await sdk.init();

// Send a request
const response = await sdk.transport.send({
  url: 'https://api.example.com/events',
  data: { event: 'pageview', page: '/home' }
});

if (response.ok) {
  console.log('Success!', response.data);
} else {
  console.error('Failed:', response.error);
}
```

### HTTP Methods

```typescript
// POST (default)
await sdk.transport.send({
  url: 'https://api.example.com/events',
  method: 'POST',
  data: { event: 'click' }
});

// GET
await sdk.transport.send({
  url: 'https://api.example.com/status',
  method: 'GET'
});

// PUT
await sdk.transport.send({
  url: 'https://api.example.com/user/123',
  method: 'PUT',
  data: { name: 'John' }
});

// DELETE
await sdk.transport.send({
  url: 'https://api.example.com/user/123',
  method: 'DELETE'
});
```

### Custom Headers

```typescript
await sdk.transport.send({
  url: 'https://api.example.com/events',
  headers: {
    'Authorization': 'Bearer YOUR_TOKEN',
    'X-API-Key': 'your-api-key',
    'X-Custom-Header': 'value'
  },
  data: { event: 'purchase' }
});
```

### Explicit Transport Selection

```typescript
// Use fetch (default)
await sdk.transport.send({
  url: 'https://api.example.com/events',
  transport: 'fetch',
  data: { event: 'click' }
});

// Use beacon (for page unload)
await sdk.transport.send({
  url: 'https://api.example.com/events',
  transport: 'beacon',
  data: { event: 'unload' }
});

// Use pixel (for maximum compatibility)
await sdk.transport.send({
  url: 'https://api.example.com/pixel',
  transport: 'pixel',
  data: { event: 'impression' }
});

// Use XHR (for older browsers)
await sdk.transport.send({
  url: 'https://api.example.com/events',
  transport: 'xhr',
  data: { event: 'click' }
});
```

### Timeout & Retries

```typescript
// Custom timeout
await sdk.transport.send({
  url: 'https://api.example.com/events',
  timeout: 10000, // 10 seconds
  data: { event: 'click' }
});

// Custom retries
await sdk.transport.send({
  url: 'https://api.example.com/events',
  retries: 5, // Retry up to 5 times
  data: { event: 'click' }
});

// No retries (fire and forget)
await sdk.transport.send({
  url: 'https://api.example.com/events',
  retries: 0,
  data: { event: 'click' }
});
```

### Configuration

```typescript
// Configure defaults
sdk.transport.configure({
  defaultTransport: 'fetch',
  defaultTimeout: 5000,
  defaultRetries: 3
});

// Add authentication hook
sdk.transport.configure({
  beforeSend: async (request) => {
    const token = await getAuthToken();
    request.headers = {
      ...request.headers,
      'Authorization': `Bearer ${token}`
    };
    return request;
  }
});

// Add logging hook
sdk.transport.configure({
  afterSend: (response) => {
    console.log('Response:', response.status, response.ok);
  }
});
```

### Events

```typescript
// Listen for all requests
sdk.on('transport:send', (request) => {
  console.log('Sending:', request.url);
});

// Listen for successful responses
sdk.on('transport:success', (response) => {
  console.log('Success:', response.status);
});

// Listen for errors
sdk.on('transport:error', (error) => {
  console.error('Error:', error.message);
});
```

## Transport Methods

### 1. Fetch (Primary)

**Modern, full-featured HTTP client**

```typescript
await sdk.transport.send({
  url: 'https://api.example.com/events',
  transport: 'fetch',
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  data: { event: 'click' },
  timeout: 5000
});
```

**Features:**
- ✅ Full HTTP methods (GET, POST, PUT, DELETE)
- ✅ Request/response headers
- ✅ JSON request/response
- ✅ Timeout support (AbortController)
- ✅ Promise-based
- ✅ CORS support

**Use cases:**
- API calls
- Analytics events
- Any request needing response data

---

### 2. Beacon (Page Unload)

**Reliable for page unload events**

```typescript
// Automatically selected on page unload
window.addEventListener('beforeunload', () => {
  sdk.transport.send({
    url: 'https://api.example.com/events',
    data: { event: 'unload' }
  });
});

// Or explicitly
await sdk.transport.send({
  url: 'https://api.example.com/events',
  transport: 'beacon',
  data: { event: 'session_end' }
});
```

**Features:**
- ✅ Guaranteed to send (queued by browser)
- ✅ Works during page unload
- ✅ Non-blocking
- ✅ POST with JSON (via Blob)

**Limitations:**
- ❌ No response data
- ❌ No retry (fire and forget)
- ❌ 64KB payload limit

**Use cases:**
- Page unload events
- Session end tracking
- Final analytics flush

---

### 3. Pixel (Ultimate Fallback)

**Works everywhere, even ancient browsers**

```typescript
await sdk.transport.send({
  url: 'https://api.example.com/pixel',
  transport: 'pixel',
  data: {
    event: 'impression',
    campaign: 'summer-sale',
    user: { id: 123 }
  }
});
```

**Features:**
- ✅ Works everywhere
- ✅ No CORS issues
- ✅ Simple and reliable
- ✅ Timeout support

**Limitations:**
- ❌ GET only (data in URL)
- ❌ ~2KB URL length limit
- ❌ No response data
- ❌ No error details

**Use cases:**
- Fallback when fetch/beacon/xhr unavailable
- Simple tracking pixels
- Maximum compatibility

**Note:** Nested objects are flattened to dot-notation:
```typescript
{ user: { id: 123, name: 'John' } }
// Becomes: ?user.id=123&user.name=John
```

---

### 4. XHR (Fetch Fallback)

**For browsers without fetch**

```typescript
await sdk.transport.send({
  url: 'https://api.example.com/events',
  transport: 'xhr',
  method: 'POST',
  data: { event: 'click' }
});
```

**Features:**
- ✅ Full HTTP methods
- ✅ Request/response headers
- ✅ JSON request/response
- ✅ Timeout support
- ✅ Broader browser support than fetch

**Use cases:**
- Fallback when fetch unavailable
- Older browser support

---

## Transport Selection

The plugin automatically selects the best transport:

```
1. User-specified transport (if provided and supported)
2. Beacon (if page is unloading and supported)
3. Fetch (if supported) ← Default
4. XHR (if supported)
5. Pixel (ultimate fallback)
```

### Automatic Beacon Selection

```typescript
// On page unload, beacon is automatically selected
window.addEventListener('beforeunload', () => {
  sdk.transport.send({
    url: 'https://api.example.com/events',
    data: { event: 'unload' }
  });
  // Uses beacon automatically!
});
```

---

## Retry Logic

### Exponential Backoff

Failed requests are automatically retried with exponential backoff:

```
Attempt 1: Immediate
Attempt 2: Wait 1s
Attempt 3: Wait 2s
Attempt 4: Wait 4s
Attempt 5: Wait 8s
Max wait: 10s
```

### Smart Retry

- ✅ **Retry 5xx errors** (server errors)
- ✅ **Retry network errors**
- ❌ **Don't retry 4xx errors** (client errors like 404, 400)

```typescript
// This will retry on 500, 502, 503
await sdk.transport.send({
  url: 'https://api.example.com/events',
  retries: 3,
  data: { event: 'click' }
});

// This will NOT retry on 404, 400, 401
await sdk.transport.send({
  url: 'https://api.example.com/not-found',
  retries: 3,
  data: { event: 'click' }
});
```

---

## Hooks

### beforeSend

Transform requests before sending:

```typescript
sdk.transport.configure({
  beforeSend: async (request) => {
    // Add authentication
    const token = await getAuthToken();
    request.headers = {
      ...request.headers,
      'Authorization': `Bearer ${token}`
    };

    // Add timestamp
    request.data = {
      ...request.data,
      timestamp: Date.now()
    };

    return request;
  }
});
```

### afterSend

Handle responses globally:

```typescript
sdk.transport.configure({
  afterSend: (response) => {
    // Log all responses
    console.log('Response:', response.status);

    // Track errors
    if (!response.ok) {
      trackError(response.error);
    }

    // Update UI
    if (response.ok) {
      showSuccessToast();
    }
  }
});
```

---

## Real-World Examples

### Analytics Tracking

```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { transportPlugin } from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK();
sdk.use(transportPlugin);
await sdk.init();

// Configure with API key
sdk.transport.configure({
  beforeSend: (request) => {
    request.headers = {
      ...request.headers,
      'X-API-Key': 'your-api-key'
    };
    return request;
  }
});

// Track events
async function trackEvent(event: string, properties: Record<string, unknown>) {
  const response = await sdk.transport.send({
    url: 'https://analytics.example.com/events',
    data: {
      event,
      properties,
      timestamp: Date.now(),
      userId: getCurrentUserId()
    }
  });

  if (!response.ok) {
    console.error('Failed to track event:', event);
  }
}

// Usage
await trackEvent('page_view', { page: '/home' });
await trackEvent('button_click', { button: 'signup' });
```

### Page Unload Tracking

```typescript
// Track when user leaves
window.addEventListener('beforeunload', () => {
  sdk.transport.send({
    url: 'https://analytics.example.com/events',
    data: {
      event: 'session_end',
      duration: getSessionDuration(),
      pages_viewed: getPagesViewed()
    }
  });
  // Automatically uses beacon!
});
```

### API Client with Retry

```typescript
class APIClient {
  constructor(private sdk: SDK) {
    // Configure authentication
    this.sdk.transport.configure({
      beforeSend: async (request) => {
        const token = await this.getToken();
        request.headers = {
          ...request.headers,
          'Authorization': `Bearer ${token}`
        };
        return request;
      }
    });
  }

  async get(endpoint: string) {
    const response = await this.sdk.transport.send({
      url: `https://api.example.com${endpoint}`,
      method: 'GET',
      retries: 3
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    return response.data;
  }

  async post(endpoint: string, data: unknown) {
    const response = await this.sdk.transport.send({
      url: `https://api.example.com${endpoint}`,
      method: 'POST',
      data,
      retries: 3
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    return response.data;
  }

  private async getToken() {
    // Your token logic
    return 'your-token';
  }
}

// Usage
const client = new APIClient(sdk);
const user = await client.get('/user/123');
await client.post('/events', { event: 'click' });
```

---

## Browser Compatibility

| Transport | Chrome | Firefox | Safari | Edge |
|-----------|--------|---------|--------|------|
| **Fetch** | ✅ 42+ | ✅ 39+ | ✅ 10.1+ | ✅ 14+ |
| **Beacon** | ✅ 39+ | ✅ 31+ | ✅ 11.1+ | ✅ 14+ |
| **XHR** | ✅ All | ✅ All | ✅ All | ✅ All |
| **Pixel** | ✅ All | ✅ All | ✅ All | ✅ All |

The plugin automatically falls back to supported transports.

---

## API Reference

### `sdk.transport.send(request)`

Send an HTTP request.

**Parameters:**
- `request.url` (string, required): URL to send request to
- `request.method` (string, optional): HTTP method (GET, POST, PUT, DELETE). Default: 'POST'
- `request.data` (unknown, optional): Data to send
- `request.headers` (Record<string, string>, optional): Custom headers
- `request.transport` (TransportMethod, optional): Force specific transport
- `request.timeout` (number, optional): Timeout in milliseconds. Default: 5000
- `request.retries` (number, optional): Max retry attempts. Default: 3

**Returns:** `Promise<TransportResponse>`
- `response.ok` (boolean): Whether request succeeded
- `response.status` (number): HTTP status code (or 0 for network errors)
- `response.data` (unknown, optional): Response data (if available)
- `response.error` (Error, optional): Error object (if failed)

### `sdk.transport.configure(options)`

Configure transport plugin.

**Parameters:**
- `options.defaultTransport` (TransportMethod, optional): Default transport to use
- `options.defaultTimeout` (number, optional): Default timeout in milliseconds
- `options.defaultRetries` (number, optional): Default max retry attempts
- `options.beforeSend` (function, optional): Hook called before sending
- `options.afterSend` (function, optional): Hook called after sending

---

## Logging

The transport plugin integrates with the logging plugin for operational visibility and debugging.

### Setup

Load the logging plugin **before** the transport plugin:

```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { loggingPlugin, transportPlugin } from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK({
  logging: { level: 'debug' }
});

sdk.use(loggingPlugin).use(transportPlugin);
await sdk.init();
```

### What Gets Logged

| Event | Level | Data Logged |
|-------|-------|-------------|
| Request start | debug | method, url, transport |
| Request success | debug | statusCode, duration (ms) |
| Request failure | error | method, url, error message, duration |
| Retry attempt | warn | attempt, maxRetries, delay (ms), url |
| Max retries exceeded | error | attempts, url |

### Privacy Guarantees

**The transport plugin NEVER logs request/response bodies or authentication headers** - only metadata like URLs, status codes, and timing information.

```typescript
// Safe: Only logs metadata
await sdk.transport.send({
  url: 'https://api.example.com/users',
  method: 'POST',
  data: { password: 'secret123' },
  headers: { Authorization: 'Bearer token' }
});

// Logs on start:
// { method: 'POST', url: 'https://api.example.com/users', transport: 'fetch' }

// Logs on success:
// { statusCode: 200, duration: 142 }

// Never logs: password, token, request body, response body
```

### Example: Performance Monitoring

```typescript
sdk.logging.onLog((entry) => {
  if (entry.namespace === 'transport') {
    if (entry.message === 'Request completed' && entry.data?.duration > 1000) {
      // Alert on slow requests
      console.warn(`Slow request: ${entry.data.duration}ms`);
    }
  }
});
```

### Example: Error Tracking

```typescript
sdk.logging.onLog((entry) => {
  if (entry.namespace === 'transport' && entry.level === 'error') {
    // Send errors to Sentry
    Sentry.captureException(new Error(entry.message), {
      extra: entry.data
    });
  }
});
```

### Load Order

The logging plugin is **optional**. If not loaded, all log calls are safely ignored:

```typescript
✅ sdk.use(loggingPlugin).use(transportPlugin); // Logging enabled
✅ sdk.use(transportPlugin);                     // No logging (graceful)
❌ sdk.use(transportPlugin).use(loggingPlugin); // No logs (load order)
```

---

## Events

### `transport:send`

Emitted when a request is sent.

```typescript
sdk.on('transport:send', (request: TransportRequest) => {
  console.log('Sending:', request.url);
});
```

### `transport:success`

Emitted when a request succeeds.

```typescript
sdk.on('transport:success', (response: TransportResponse) => {
  console.log('Success:', response.status);
});
```

### `transport:error`

Emitted when a request fails (after all retries).

```typescript
sdk.on('transport:error', (error: Error) => {
  console.error('Failed:', error.message);
});
```

---

## TypeScript

Full TypeScript support with exported types:

```typescript
import type {
  Transport,
  TransportConfig,
  TransportMethod,
  TransportPlugin,
  TransportRequest,
  TransportResponse
} from '@prosdevlab/sdk-kit-plugins';

const request: TransportRequest = {
  url: 'https://api.example.com/events',
  method: 'POST',
  data: { event: 'click' },
  timeout: 5000,
  retries: 3
};

const response: TransportResponse = await sdk.transport.send(request);
```

---

## Best Practices

### 1. Use Beacon for Page Unload

```typescript
// ✅ Good: Beacon is reliable
window.addEventListener('beforeunload', () => {
  sdk.transport.send({
    url: 'https://api.example.com/events',
    data: { event: 'unload' }
  });
});

// ❌ Bad: Fetch may not complete
window.addEventListener('beforeunload', async () => {
  await sdk.transport.send({
    url: 'https://api.example.com/events',
    transport: 'fetch', // May not complete!
    data: { event: 'unload' }
  });
});
```

### 2. Set Reasonable Timeouts

```typescript
// ✅ Good: Reasonable timeout
await sdk.transport.send({
  url: 'https://api.example.com/events',
  timeout: 5000, // 5 seconds
  data: { event: 'click' }
});

// ❌ Bad: Too long
await sdk.transport.send({
  url: 'https://api.example.com/events',
  timeout: 60000, // 1 minute is too long!
  data: { event: 'click' }
});
```

### 3. Don't Retry Client Errors

```typescript
// ✅ Good: Retry server errors
await sdk.transport.send({
  url: 'https://api.example.com/events',
  retries: 3, // Will retry 500, 502, 503
  data: { event: 'click' }
});

// ℹ️ Note: 4xx errors are NOT retried automatically
// (404, 400, 401, etc. are client errors)
```

### 4. Use Hooks for Cross-Cutting Concerns

```typescript
// ✅ Good: Centralized auth
sdk.transport.configure({
  beforeSend: async (request) => {
    request.headers = {
      ...request.headers,
      'Authorization': `Bearer ${await getToken()}`
    };
    return request;
  }
});

// ❌ Bad: Auth in every request
await sdk.transport.send({
  url: 'https://api.example.com/events',
  headers: { 'Authorization': `Bearer ${await getToken()}` },
  data: { event: 'click' }
});
```

---

## Troubleshooting

### Request Times Out

```typescript
// Increase timeout
await sdk.transport.send({
  url: 'https://slow-api.example.com/events',
  timeout: 10000, // 10 seconds
  data: { event: 'click' }
});
```

### CORS Errors

```typescript
// Use pixel transport (no CORS)
await sdk.transport.send({
  url: 'https://third-party.example.com/pixel',
  transport: 'pixel',
  data: { event: 'impression' }
});
```

### Requests Failing

```typescript
// Check response
const response = await sdk.transport.send({
  url: 'https://api.example.com/events',
  data: { event: 'click' }
});

if (!response.ok) {
  console.error('Status:', response.status);
  console.error('Error:', response.error);
}

// Listen for errors
sdk.on('transport:error', (error) => {
  console.error('Transport error:', error);
});
```

---

## License

MIT

