/**
 * Logging Plugin
 *
 * Production-grade structured logging using Pino.
 * Provides logging capabilities to other plugins via hold().
 *
 * Features:
 * - Structured JSON logging
 * - Child loggers with context
 * - Log redaction for security
 * - Pretty printing in development
 * - High performance
 * - Multiple transports
 */

import type { PluginFunction } from '@prosdevlab/sdk-kit';
import type { Logger as PinoLogger, LoggerOptions as PinoOptions } from 'pino';
import pino from 'pino';

/**
 * Log level type matching pino levels
 */
export type LogLevel = 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal';

/**
 * Log levels in priority order
 */
const LOG_LEVELS: Record<LogLevel, number> = {
  trace: 0,
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  fatal: 50,
};

/**
 * Logging plugin configuration
 */
export interface LoggingPluginConfig {
  logging?: {
    /**
     * Enable/disable logging globally
     * @default true
     */
    enabled?: boolean;

    /**
     * Minimum log level to output
     * @default 'info'
     */
    level?: LogLevel;

    /**
     * Enable pretty printing (for development)
     * @default false
     */
    prettyPrint?: boolean;

    /**
     * Fields to redact from logs (security)
     * @default ['password', 'token', 'authorization', 'cookie']
     */
    redact?: string[];

    /**
     * Base context to include in all logs
     * @example { service: 'my-app', environment: 'production' }
     */
    base?: Record<string, unknown>;

    /**
     * Custom pino options (advanced)
     */
    pinoOptions?: PinoOptions;

    /**
     * Browser console fallback when pino isn't available
     * @default true
     */
    browserFallback?: boolean;
  };
}

/**
 * Log entry structure for events
 */
export interface LogEntry {
  level: LogLevel;
  namespace: string;
  message: string;
  data?: unknown;
  timestamp: number;
}

/**
 * Public logging API exposed to SDK instance
 */
export interface LoggingPlugin {
  /**
   * Get the root pino logger instance
   */
  logger: PinoLogger;

  /**
   * Create a child logger with additional context
   *
   * @param bindings - Context to include in all logs from this child
   * @returns Child logger instance
   *
   * @example
   * ```typescript
   * const requestLogger = sdk.logging.child({ requestId: '123' });
   * requestLogger.info('Processing request');
   * // Output: { requestId: '123', msg: 'Processing request', ... }
   * ```
   */
  child(bindings: Record<string, unknown>): PinoLogger;

  /**
   * Subscribe to log entries
   *
   * @param handler - Function to call for each log entry
   * @returns Unsubscribe function
   */
  onLog(handler: (entry: LogEntry) => void): () => void;
}

/**
 * Detect if running in browser environment
 */
function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.document !== 'undefined';
}

/**
 * Create browser console logger fallback
 */
function createBrowserLogger(bindings: Record<string, unknown> = {}): PinoLogger {
  const mockLogger = {
    trace: (data: unknown, msg: string) => console.debug(Object.assign({}, bindings, data), msg),
    debug: (data: unknown, msg: string) => console.debug(Object.assign({}, bindings, data), msg),
    info: (data: unknown, msg: string) => console.info(Object.assign({}, bindings, data), msg),
    warn: (data: unknown, msg: string) => console.warn(Object.assign({}, bindings, data), msg),
    error: (data: unknown, msg: string) => console.error(Object.assign({}, bindings, data), msg),
    fatal: (data: unknown, msg: string) => console.error(Object.assign({}, bindings, data), msg),
    child: (childBindings: Record<string, unknown>) =>
      createBrowserLogger(Object.assign({}, bindings, childBindings)),
    level: 'info',
  } as unknown as PinoLogger;

  return mockLogger;
}

/**
 * Logging Plugin
 *
 * Provides production-grade structured logging to other plugins and SDK users.
 * Uses Pino for high-performance JSON logging with rich features.
 *
 * @example Basic usage
 * ```typescript
 * const sdk = new SDK({
 *   logging: {
 *     level: 'info',
 *     prettyPrint: process.env.NODE_ENV === 'development',
 *     redact: ['password', 'ssn'],
 *     base: { service: 'my-app' }
 *   }
 * });
 *
 * sdk.use(loggingPlugin);
 * sdk.use(storagePlugin); // Can now use plugin.log()
 * ```
 *
 * @example Plugin usage
 * ```typescript
 * function storagePlugin(plugin, instance, config) {
 *   plugin.ns('storage');
 *
 *   // Simple logging
 *   plugin.log('info', 'Storage initialized');
 *
 *   // Structured data
 *   plugin.log('debug', 'Cache hit', { key: 'user:123', ttl: 3600 });
 *
 *   // Error logging
 *   plugin.log('error', 'Failed to save', { error, key });
 * }
 * ```
 *
 * @example Advanced usage with child loggers
 * ```typescript
 * // Create contextual logger
 * const requestLogger = sdk.logging.child({ requestId: '123', userId: '456' });
 *
 * // All logs from this logger include the context
 * requestLogger.info('Processing request');
 * // Output: { requestId: '123', userId: '456', msg: 'Processing request', ... }
 * ```
 *
 * @example Log aggregation
 * ```typescript
 * // Subscribe to all log entries
 * sdk.logging.onLog((entry) => {
 *   // Send to external service
 *   datadog.log(entry);
 *   sentry.addBreadcrumb(entry);
 * });
 * ```
 */
export const loggingPlugin: PluginFunction = (plugin, instance, config) => {
  // 1. Set namespace
  plugin.ns('logging');

  // 2. Set defaults
  plugin.defaults({
    logging: {
      enabled: true,
      level: 'info',
      prettyPrint: false,
      redact: ['password', 'token', 'authorization', 'cookie', 'apiKey', 'api_key'],
      browserFallback: true,
    },
  });

  // Get configuration
  const enabled = config.get<boolean>('logging.enabled') ?? true;
  const level = config.get<LogLevel>('logging.level') ?? 'info';
  const prettyPrint = config.get<boolean>('logging.prettyPrint') ?? false;
  const redact = config.get<string[]>('logging.redact') ?? [];
  const base = config.get<Record<string, unknown>>('logging.base') ?? {};
  const customOptions = config.get<PinoOptions>('logging.pinoOptions') ?? {};
  const browserFallback = config.get<boolean>('logging.browserFallback') ?? true;

  // Create pino logger instance
  let logger: PinoLogger;

  if (isBrowser() && browserFallback) {
    // Browser environment: use console fallback
    logger = createBrowserLogger();
  } else {
    // Node environment: use full pino
    const pinoOptions: PinoOptions = {
      level,
      base,
      redact: redact.length > 0 ? redact : undefined,
      ...customOptions,
    };

    // Add pretty printing if requested
    if (prettyPrint) {
      const target: pino.TransportTargetOptions = {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      };
      pinoOptions.transport = target;
    }

    logger = pino(pinoOptions);
  }

  // 3. Hold capability for other plugins
  plugin.hold({
    /**
     * Log a message with namespace context
     *
     * @param level - Log level
     * @param message - Log message
     * @param data - Optional structured data
     *
     * @example
     * ```typescript
     * plugin.log('info', 'Operation started');
     * plugin.log('debug', 'Cache hit', { key: 'user:123' });
     * plugin.log('error', 'Operation failed', { error, context });
     * ```
     */
    log(this: { namespace?: string }, level: LogLevel, message: string, data?: unknown): void {
      if (!enabled) {
        return;
      }

      // Filter by log level
      const minLevel = config.get<LogLevel>('logging.level') ?? 'info';
      if (LOG_LEVELS[level] < LOG_LEVELS[minLevel]) {
        return;
      }

      // Get namespace from calling plugin
      const namespace = this.namespace || 'sdk';

      // Create log entry
      const entry: LogEntry = {
        level,
        namespace,
        message,
        data,
        timestamp: Date.now(),
      };

      // Log with pino (includes namespace in structured data)
      const logData = data ? { namespace, ...data } : { namespace };

      switch (level) {
        case 'trace':
          logger.trace(logData, message);
          break;
        case 'debug':
          logger.debug(logData, message);
          break;
        case 'info':
          logger.info(logData, message);
          break;
        case 'warn':
          logger.warn(logData, message);
          break;
        case 'error':
          logger.error(logData, message);
          break;
        case 'fatal':
          logger.fatal(logData, message);
          break;
      }

      // Emit event for programmatic access
      plugin.emit('log:entry', entry);
    },
  });

  // 4. Expose to instance for user access
  plugin.expose({
    logging: {
      /**
       * Root pino logger instance
       */
      logger,

      /**
       * Create child logger with context
       */
      child(bindings: Record<string, unknown>): PinoLogger {
        return logger.child(bindings);
      },

      /**
       * Subscribe to log entries
       */
      onLog(handler: (entry: LogEntry) => void): () => void {
        return instance.on('log:entry', handler);
      },
    },
  });

  // Log initialization
  instance.on('sdk:ready', () => {
    if (enabled) {
      // Use plugin.log() to respect level filtering
      plugin.log?.('debug', `Logging initialized (level: ${level})`);
    }
  });
};

/**
 * TypeScript module augmentation for type-safe plugin.log() calls
 */
declare module '@prosdevlab/sdk-kit' {
  interface Plugin {
    /**
     * Log a message with automatic namespace tracking
     *
     * Provided by the logging plugin via hold(). Uses Pino for
     * production-grade structured logging.
     *
     * @param level - Log level (trace, debug, info, warn, error, fatal)
     * @param message - Log message
     * @param data - Optional structured data to include
     *
     * @example
     * ```typescript
     * plugin.log('info', 'Plugin initialized');
     * plugin.log('debug', 'Cache hit', { key: 'user:123', ttl: 3600 });
     * plugin.log('error', 'Operation failed', { error, context });
     * ```
     */
    log?(level: LogLevel, message: string, data?: unknown): void;
  }
}
