# Logging Plugin

Production-grade structured logging for SDK Kit using Pino. Provides logging capabilities to other plugins via `plugin.hold()` and a powerful user-facing API for application-level logging.

## Features

- **Structured Logging**: JSON output via Pino for production
- **Plugin-to-Plugin API**: Other plugins can call `plugin.log()` with automatic namespace tracking
- **Child Loggers**: Create contextual loggers with bound data
- **Log Redaction**: Automatically redact sensitive fields (passwords, tokens, etc.)
- **Pretty Printing**: Human-readable output for development
- **Log Level Filtering**: Filter logs by minimum severity level
- **Event Emission**: Subscribe to all log entries for aggregation
- **Browser Support**: Graceful fallback to console in browsers
- **Type-Safe**: Full TypeScript support with module augmentation

## Installation

```bash
pnpm add @prosdevlab/sdk-kit @prosdevlab/sdk-kit-plugins
```

The logging plugin depends on `pino` and `pino-pretty`, which are included as dependencies.

## Basic Usage

### For SDK Users

```typescript
import { SDK } from '@prosdevlab/sdk-kit';
import { loggingPlugin } from '@prosdevlab/sdk-kit-plugins/logging';

const sdk = new SDK({
  logging: {
    level: 'info',
    prettyPrint: process.env.NODE_ENV === 'development'
  }
});

sdk.use(loggingPlugin);
await sdk.init();

// Direct pino access
sdk.logging.logger.info({ userId: 123 }, 'User logged in');

// Child logger with context
const requestLogger = sdk.logging.child({ requestId: '456' });
requestLogger.info('Processing request');
requestLogger.debug({ itemCount: 5 }, 'Items loaded');
```

### For Plugin Authors

```typescript
import type { PluginFunction } from '@prosdevlab/sdk-kit';

const storagePlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('storage');

  // Check if logging is available
  if (!plugin.hasCapability('log')) {
    console.warn('[storage] Logging not available');
  }

  // Use logging with automatic namespace
  plugin.log?.('info', 'Storage initialized');

  plugin.expose({
    storage: {
      set(key: string, value: unknown) {
        plugin.log?.('debug', 'Setting value', { key });
        // ... storage logic ...
        plugin.log?.('debug', 'Value set successfully');
      }
    }
  });
};

// IMPORTANT: Load logging plugin BEFORE plugins that use it
sdk.use(loggingPlugin).use(storagePlugin);
```

## Configuration

```typescript
const sdk = new SDK({
  logging: {
    // Enable/disable logging (default: true)
    enabled: true,

    // Minimum log level (default: 'info')
    level: 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal',

    // Pretty print for development (default: false)
    prettyPrint: true,

    // Fields to redact from logs (default: ['password', 'token', 'authorization', 'cookie', 'apiKey', 'api_key'])
    redact: ['password', 'ssn', 'creditCard'],

    // Base context included in all logs (default: {})
    base: { service: 'my-app', environment: 'production' },

    // Browser console fallback (default: true)
    browserFallback: true,

    // Advanced: Custom pino options
    pinoOptions: {
      // See pino documentation for all options
      formatters: {
        level: (label) => {
          return { level: label };
        }
      }
    }
  }
});
```

### Configuration Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `enabled` | `boolean` | `true` | Enable/disable all logging |
| `level` | `LogLevel` | `'info'` | Minimum log level to output |
| `prettyPrint` | `boolean` | `false` | Enable pretty printing for development |
| `redact` | `string[]` | `['password', 'token', ...]` | Fields to redact from logs |
| `base` | `object` | `{}` | Base context for all logs |
| `browserFallback` | `boolean` | `true` | Use console.* in browser environments |
| `pinoOptions` | `PinoOptions` | `{}` | Advanced pino configuration |

### Log Levels

Levels in order of severity (highest to lowest):

1. `fatal` - Application crash, requires immediate attention
2. `error` - Error conditions that should be investigated
3. `warn` - Warning messages about potential issues
4. `info` - General informational messages (default)
5. `debug` - Detailed debugging information
6. `trace` - Very verbose tracing information

## API Reference

### For SDK Users

#### `logging.logger`

The root Pino logger instance with full Pino API access.

```typescript
sdk.logging.logger.info('Application started');
sdk.logging.logger.error({ error }, 'Operation failed');
sdk.logging.logger.child({ module: 'auth' }).info('User authenticated');
```

#### `logging.child(bindings: Record<string, unknown>): PinoLogger`

Create a child logger with bound context.

```typescript
// Create request-scoped logger
const requestLogger = sdk.logging.child({
  requestId: req.id,
  userId: req.user.id
});

// All logs from this logger include the context
requestLogger.info('Request started');
requestLogger.debug({ path: req.path }, 'Processing path');
requestLogger.info('Request completed');

// Output includes: { requestId: '...', userId: '...', ... }
```

#### `logging.onLog(handler: (entry: LogEntry) => void): () => void`

Subscribe to all log entries for external aggregation.

```typescript
// Send logs to external service
const unsubscribe = sdk.logging.onLog((entry) => {
  // entry: { level, namespace, message, data, timestamp }

  // Send to Datadog
  datadogLogs.logger.log(entry.message, entry.data, entry.level);

  // Send to Sentry breadcrumb
  Sentry.addBreadcrumb({
    category: entry.namespace,
    message: entry.message,
    level: entry.level,
    data: entry.data
  });
});

// Later: unsubscribe()
```

### For Plugin Authors

#### `plugin.log(level: LogLevel, message: string, data?: unknown): void`

Log a message with automatic namespace tracking.

**Available after loading logging plugin via `plugin.hold()`.**

```typescript
// Simple message
plugin.log('info', 'Plugin initialized');

// With structured data
plugin.log('debug', 'Cache hit', { key: 'user:123', ttl: 3600 });

// Error logging
plugin.log('error', 'Operation failed', { error, context });
```

**TypeScript Support:**

```typescript
import '@prosdevlab/sdk-kit-plugins/logging'; // Triggers module augmentation

// TypeScript now knows about plugin.log()
plugin.log('info', 'Message'); // Full autocomplete and type checking
```

## Load Order

**⚠️ IMPORTANT:** The logging plugin must be loaded **before** any plugins that use `plugin.log()`.

```typescript
// ✅ Correct: logging loaded first
sdk.use(loggingPlugin)
   .use(storagePlugin)  // Can use plugin.log()
   .use(transportPlugin); // Can use plugin.log()

// ❌ Incorrect: logging loaded after
sdk.use(storagePlugin)   // Cannot use plugin.log() yet
   .use(loggingPlugin)
   .use(transportPlugin); // Can use plugin.log()
```

### Graceful Degradation

Use optional chaining and `hasCapability()` for optional logging:

```typescript
function myPlugin(plugin, instance, config) {
  plugin.ns('myPlugin');

  // Check availability
  if (!plugin.hasCapability('log')) {
    console.warn('[myPlugin] Logging not available');
  }

  // Safe usage with optional chaining
  plugin.log?.('info', 'Plugin initialized');
}
```

## Examples

### Development Mode

```typescript
const sdk = new SDK({
  logging: {
    level: 'debug',
    prettyPrint: true // Human-readable output
  }
});

sdk.use(loggingPlugin);
await sdk.init();

sdk.logging.logger.debug('Debug mode enabled');
// Pretty output:
// [14:30:15.123] DEBUG (12345): Debug mode enabled
```

### Production Mode

```typescript
const sdk = new SDK({
  logging: {
    level: 'info',
    prettyPrint: false, // JSON output
    redact: ['password', 'token', 'ssn'],
    base: {
      service: 'my-app',
      version: '1.0.0',
      environment: 'production'
    }
  }
});

sdk.use(loggingPlugin);
await sdk.init();

sdk.logging.logger.info({ userId: 123 }, 'User logged in');
// JSON output:
// {"level":30,"service":"my-app","version":"1.0.0","environment":"production","userId":123,"msg":"User logged in"}
```

### Request Tracing

```typescript
// Express middleware example
app.use((req, res, next) => {
  // Create request-scoped logger
  req.logger = sdk.logging.child({
    requestId: uuid(),
    method: req.method,
    path: req.path,
    ip: req.ip
  });

  req.logger.info('Request started');

  res.on('finish', () => {
    req.logger.info({ statusCode: res.statusCode }, 'Request completed');
  });

  next();
});

// In route handlers
app.get('/users/:id', (req, res) => {
  req.logger.debug({ userId: req.params.id }, 'Fetching user');
  // All logs include requestId, method, path, ip
});
```

### Log Aggregation

```typescript
// Send all logs to multiple destinations
sdk.logging.onLog((entry) => {
  // Datadog
  if (entry.level === 'error' || entry.level === 'fatal') {
    datadog.log(entry);
  }

  // Sentry (errors only)
  if (entry.level === 'error' || entry.level === 'fatal') {
    Sentry.captureException(entry.data?.error || new Error(entry.message), {
      level: entry.level,
      tags: { namespace: entry.namespace },
      extra: entry.data
    });
  }

  // LogRocket
  LogRocket.log(entry.level, entry.message, entry.data);
});
```

### Plugin with Logging

```typescript
import type { PluginFunction } from '@prosdevlab/sdk-kit';

const analyticsPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('analytics');

  // Log initialization
  plugin.log?.('info', 'Analytics plugin initializing');

  const apiKey = config.get('analytics.apiKey');
  if (!apiKey) {
    plugin.log?.('warn', 'No API key configured');
  }

  plugin.expose({
    track(event: string, properties?: Record<string, unknown>) {
      plugin.log?.('debug', 'Tracking event', { event, properties });

      try {
        // Send to analytics service
        sendToAnalytics(event, properties);
        plugin.log?.('debug', 'Event tracked successfully', { event });
      } catch (error) {
        plugin.log?.('error', 'Failed to track event', { event, error });
      }
    }
  });

  instance.on('sdk:ready', () => {
    plugin.log?.('info', 'Analytics plugin ready', {
      apiKey: apiKey ? '***' : null
    });
  });
};

// Load order matters!
sdk.use(loggingPlugin).use(analyticsPlugin);
```

## TypeScript

The plugin extends the `Plugin` interface via module augmentation:

```typescript
import '@prosdevlab/sdk-kit-plugins/logging';
import type { Plugin } from '@prosdevlab/sdk-kit';

function myPlugin(plugin: Plugin) {
  // TypeScript knows about plugin.log()
  plugin.log('info', 'Message'); // ✅ Type-safe
  plugin.log('invalid', 'Message'); // ❌ TypeScript error
}
```

## Browser vs Node.js

### Node.js

Full Pino features with high-performance JSON logging:

- JSON output
- Pretty printing via `pino-pretty`
- Custom transports
- Log rotation support
- All pino options available

### Browser

Graceful fallback to console methods:

- Structured data passed to console
- Level-specific methods (`console.debug`, `console.info`, etc.)
- Child loggers supported
- Same API surface

```typescript
// Automatic detection
const sdk = new SDK({
  logging: {
    browserFallback: true // default
  }
});
```

## Performance

Pino is one of the fastest Node.js loggers:

- Asynchronous logging
- JSON stringification optimizations
- Minimal overhead
- Production-ready

## License

MIT
