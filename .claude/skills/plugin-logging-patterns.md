# Plugin Logging Integration Patterns

Best practices for adding `plugin.log()` capabilities to SDK Kit plugins.

## When to Use

- Adding logging to existing plugins
- Debugging plugin behavior
- Operational visibility
- Performance monitoring

## Privacy Rules (CRITICAL)

### NEVER LOG

**User Data:**
- ❌ Stored values: `{ value: userData }`
- ❌ Request/response bodies: `{ body: request.body }`
- ❌ Queued data: `{ item: queueItem.data }`

**Authentication:**
- ❌ Passwords: `{ password: user.password }`
- ❌ Tokens: `{ token: session.token }`
- ❌ API keys: `{ apiKey: config.apiKey }`
- ❌ Auth headers: `{ authorization: headers.authorization }`

**PII:**
- ❌ Email addresses
- ❌ Full names
- ❌ Phone numbers
- ❌ Credit card numbers
- ❌ Social security numbers

### ALWAYS LOG

**Metadata:**
- ✅ Keys (not values): `{ key: 'user:123' }`
- ✅ Backend types: `{ backend: 'localStorage' }`
- ✅ Methods: `{ method: 'POST' }`
- ✅ URLs (without query params with secrets): `{ url: 'https://api.example.com/users' }`
- ✅ Transport types: `{ transport: 'fetch' }`

**Metrics:**
- ✅ Counts: `{ queueSize: 42, batchCount: 10 }`
- ✅ Durations: `{ duration: 150 }` (milliseconds)
- ✅ Timestamps: `{ timestamp: Date.now() }`
- ✅ Status codes: `{ statusCode: 200 }`

**Configuration:**
- ✅ TTL values: `{ ttl: 3600 }`
- ✅ Thresholds: `{ maxSize: 1000 }`
- ✅ Intervals: `{ flushInterval: 5000 }`

## Log Levels

### trace (10)
**Use for:** Very verbose, fine-grained operations

```typescript
// Cache hits/misses
plugin.log?.('trace', 'Cache hit', { key, backend });
plugin.log?.('trace', 'Cache miss', { key, backend });
```

### debug (20)
**Use for:** Normal operations, helpful for debugging

```typescript
// Operation start/end
plugin.log?.('debug', 'Setting value', { key, backend, ttl });
plugin.log?.('debug', 'Request completed', { statusCode, duration });

// Configuration
plugin.log?.('debug', 'Backend initialized', { backend });
```

### info (30)
**Use for:** Important user actions, state changes

```typescript
// Manual actions
plugin.log?.('info', 'Manual flush triggered', { count });

// State changes
plugin.log?.('info', 'Configuration updated', { maxSize, flushInterval });
```

### warn (40)
**Use for:** Degraded functionality, retries, fallbacks

```typescript
// Retries
plugin.log?.('warn', 'Retrying request', { attempt, maxRetries, delay });

// Fallbacks
plugin.log?.('warn', 'Backend unavailable, using fallback', {
  requested: 'localStorage',
  fallback: 'memory'
});

// Resource limits
plugin.log?.('warn', 'Queue full, evicting oldest item', { maxSize });
```

### error (50)
**Use for:** Operation failures

```typescript
// Request failures
plugin.log?.('error', 'Request failed', {
  method,
  url,
  error: err.message,
  duration
});

// Max retries
plugin.log?.('error', 'Max retries exceeded', { attempts, url });

// Flush failures
plugin.log?.('error', 'Flush failed', {
  error: err.message,
  count
});
```

### fatal (60)
**Use for:** Critical system failures (rare in plugins)

```typescript
// Only for unrecoverable errors
plugin.log?.('fatal', 'Plugin initialization failed', {
  error: err.message
});
```

## Standard Logging Points by Plugin Type

### Storage Plugin

```typescript
// Backend initialization
plugin.log?.('debug', 'Storage backend initialized', { backend });

// Set operation
plugin.log?.('debug', 'Setting value', {
  key: namespacedKey,  // ✅ key is OK
  backend,
  ttl: ttl || null
});
// NEVER: { value: value } ❌

// Get operation - hit
plugin.log?.('trace', 'Cache hit', {
  key: namespacedKey,
  backend
});

// Get operation - miss
plugin.log?.('trace', 'Cache miss', {
  key: namespacedKey,
  backend
});

// Remove operation
plugin.log?.('debug', 'Removing value', {
  key: namespacedKey,
  backend
});

// Clear operation
plugin.log?.('info', 'Clearing storage', {
  backend,
  namespace: namespace || null
});

// Backend fallback
plugin.log?.('warn', 'Storage backend unavailable, using fallback', {
  requested: backendType,
  fallback: 'memory'
});

// Parse errors
plugin.log?.('warn', 'Failed to parse stored value', {
  key: namespacedKey,
  backend,
  error: err.message
});
```

### Transport Plugin

```typescript
// Request start
const startTime = Date.now();
plugin.log?.('debug', 'Sending request', {
  method: request.method || 'POST',
  url: request.url,  // ✅ URL is OK (no query params with secrets)
  transport: transportType
});
// NEVER: { body: request.body } ❌
// NEVER: { headers: request.headers } ❌

// Request success
plugin.log?.('debug', 'Request completed', {
  statusCode: response.status,
  duration: Date.now() - startTime
});
// NEVER: { data: response.data } ❌

// Request failure
plugin.log?.('error', 'Request failed', {
  method: request.method || 'POST',
  url: request.url,
  error: err.message,  // ✅ message only
  duration: Date.now() - startTime
});

// Retry attempt
plugin.log?.('warn', 'Retrying request', {
  attempt: attemptNumber,
  maxRetries,
  delay,
  url: request.url
});

// Max retries exceeded
plugin.log?.('error', 'Max retries exceeded', {
  attempts: maxRetries + 1,
  url: request.url
});
```

### Queue Plugin

```typescript
// Item enqueued
plugin.log?.('debug', 'Item added to queue', {
  queueSize: queue.length
});
// NEVER: { item: item.data } ❌

// Queue full (FIFO eviction)
plugin.log?.('warn', 'Queue full, evicting oldest item', {
  maxSize: config.maxQueueSize
});

// Manual flush
plugin.log?.('info', 'Flushing queue', {
  trigger: 'manual',
  count: queue.length
});

// Auto-flush (size threshold)
plugin.log?.('debug', 'Flushing queue', {
  trigger: 'size',
  count: queue.length,
  threshold: config.maxSize
});

// Auto-flush (time interval)
plugin.log?.('debug', 'Flushing queue', {
  trigger: 'interval',
  count: queue.length
});

// Flush complete
const startTime = Date.now();
// ... flush operation ...
plugin.log?.('debug', 'Queue flushed', {
  count,
  duration: Date.now() - startTime
});

// Flush error
plugin.log?.('error', 'Flush failed', {
  error: err.message,
  count
});
```

## Testing Patterns

### Privacy Test Template

```typescript
it('should never log sensitive data', async () => {
  const sdk = new SDK({ logging: { level: 'trace' } });
  sdk.use(loggingPlugin).use(myPlugin);
  await sdk.init();

  const logs: LogEntry[] = [];
  sdk.logging.onLog((entry) => logs.push(entry));

  // Perform operation with sensitive data
  sdk.myPlugin.operation({
    password: 'secret123',
    token: 'bearer-xyz',
    creditCard: '4111111111111111'
  });

  // Verify logs don't contain sensitive data
  const allLogsStr = JSON.stringify(logs);
  expect(allLogsStr).not.toContain('secret123');
  expect(allLogsStr).not.toContain('bearer-xyz');
  expect(allLogsStr).not.toContain('4111111111111111');

  // But should contain metadata
  expect(allLogsStr).toContain('myPlugin');
  expect(allLogsStr).toContain('operation');
});
```

### Graceful Degradation Test Template

```typescript
it('should work without logging plugin (graceful degradation)', async () => {
  const sdk = new SDK();
  sdk.use(myPlugin); // No loggingPlugin loaded
  await sdk.init();

  // Should not throw errors
  expect(() => {
    sdk.myPlugin.operation({ data: 'test' });
  }).not.toThrow();
});
```

### Log Level Test Template

```typescript
it('should log at appropriate levels', async () => {
  const sdk = new SDK({ logging: { level: 'debug' } });
  sdk.use(loggingPlugin).use(myPlugin);
  await sdk.init();

  const logs: LogEntry[] = [];
  sdk.logging.onLog((entry) => logs.push(entry));

  // Trigger operations
  sdk.myPlugin.normalOperation();
  sdk.myPlugin.retryableOperation();
  sdk.myPlugin.failingOperation();

  // Verify levels
  const debugLog = logs.find(l => l.message === 'Normal operation');
  expect(debugLog?.level).toBe('debug');

  const warnLog = logs.find(l => l.message === 'Retrying operation');
  expect(warnLog?.level).toBe('warn');

  const errorLog = logs.find(l => l.message === 'Operation failed');
  expect(errorLog?.level).toBe('error');
});
```

## Documentation Template

Add this section to plugin README.md:

```markdown
## Logging

The [plugin name] plugin integrates with the logging plugin for operational visibility.

### Setup

Load the logging plugin **before** the [plugin name] plugin:

\`\`\`typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { loggingPlugin, myPlugin } from '@prosdevlab/sdk-kit-plugins';

const sdk = new SDK({
  logging: { level: 'debug' }
});

sdk.use(loggingPlugin).use(myPlugin);
await sdk.init();
\`\`\`

### What Gets Logged

| Operation | Level | Data Logged |
|-----------|-------|-------------|
| operation1 | debug | key, backend |
| operation2 | info | count, trigger |
| error | error | error message, duration |

### Privacy Guarantees

**The [plugin name] plugin NEVER logs [sensitive data types]** - only metadata like [examples].

\`\`\`typescript
// Safe: Only logs metadata
sdk.myPlugin.operation({ sensitiveData: 'secret' });
// Logs: { key: 'operation', status: 'success' }
// Never logs: sensitiveData value
\`\`\`

### Load Order

The logging plugin is **optional**. If not loaded, all log calls are safely ignored:

\`\`\`typescript
✅ sdk.use(loggingPlugin).use(myPlugin); // Logging enabled
✅ sdk.use(myPlugin);                     // No logging (graceful)
❌ sdk.use(myPlugin).use(loggingPlugin); // No logs (load order)
\`\`\`
```

## Common Mistakes to Avoid

❌ **Logging raw objects**
```typescript
plugin.log('debug', 'Got data', { data: rawObject }); // ❌
```

✅ **Logging metadata only**
```typescript
plugin.log('debug', 'Got data', {
  size: JSON.stringify(rawObject).length,
  type: typeof rawObject
}); // ✅
```

---

❌ **Logging in production without filtering**
```typescript
plugin.log('trace', 'Detailed debug info', { ... }); // ❌ Always logged
```

✅ **Respecting log levels**
```typescript
// User sets level: 'info' in production
// trace/debug logs won't output ✅
plugin.log('trace', 'Detailed debug info', { ... }); // Filtered out
```

---

❌ **Forgetting optional chaining**
```typescript
plugin.log('info', 'Message'); // ❌ Throws if no logging plugin
```

✅ **Using optional chaining**
```typescript
plugin.log?.('info', 'Message'); // ✅ Graceful degradation
```

## Performance Considerations

### Good: Log levels prevent work in production

```typescript
// With level: 'info', this won't execute the function
plugin.log?.('debug', 'Message', {
  expensive: computeExpensiveData() // ✅ Skipped by level filter
});
```

### Better: Short-circuit expensive operations

```typescript
// Only compute if debug logging enabled
if (plugin.hasCapability?.('log')) {
  const data = computeExpensiveData();
  plugin.log?.('debug', 'Message', { data });
}
```

## Summary

**Golden Rules:**
1. Never log sensitive data (values, bodies, auth)
2. Always use optional chaining (`plugin.log?.()`)
3. Log metadata, not data
4. Test privacy guarantees
5. Document what is/isn't logged
6. Use appropriate log levels
7. Consider performance impact
