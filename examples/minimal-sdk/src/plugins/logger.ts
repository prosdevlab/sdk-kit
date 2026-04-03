/**
 * Logger Plugin
 *
 * Demonstrates:
 * - Setting a namespace
 * - Providing config defaults
 * - Listening to events
 * - Exposing public methods
 */

import type { PluginFunction } from '@prosdevlab/sdk-kit';

export const loggerPlugin: PluginFunction = (plugin, instance, config) => {
  // 1. Set namespace (required for each plugin)
  plugin.ns('logger');

  // 2. Provide default configuration
  plugin.defaults({
    logger: {
      enabled: true,
      level: 'info', // 'debug' | 'info' | 'warn' | 'error'
      prefix: '[MySDK]',
    },
  });

  // Internal state
  const logs: string[] = [];

  /**
   * Internal log function
   */
  function log(level: string, message: string, data?: any) {
    const enabled = config.get<boolean>('logger.enabled');
    const configLevel = config.get<string>('logger.level');
    const prefix = config.get<string>('logger.prefix');

    if (!enabled) return;

    // Simple level filtering
    const levels = ['debug', 'info', 'warn', 'error'];
    if (levels.indexOf(level) < levels.indexOf(configLevel)) {
      return;
    }

    const timestamp = new Date().toISOString();
    const logMessage = `${timestamp} ${prefix} [${level.toUpperCase()}] ${message}`;

    console.log(logMessage, data || '');
    logs.push(logMessage);

    // Emit event so other plugins can react
    plugin.emit('logger:logged', { level, message, data });
  }

  // 3. Expose public API methods
  plugin.expose({
    /**
     * Log a debug message
     */
    debug(message: string, data?: any) {
      log('debug', message, data);
    },

    /**
     * Log an info message
     */
    info(message: string, data?: any) {
      log('info', message, data);
    },

    /**
     * Log a warning message
     */
    warn(message: string, data?: any) {
      log('warn', message, data);
    },

    /**
     * Log an error message
     */
    error(message: string, data?: any) {
      log('error', message, data);
    },

    /**
     * Get all logs
     */
    getLogs() {
      return [...logs];
    },
  });

  // 4. Listen to SDK lifecycle events
  instance.on('sdk:ready', () => {
    log('info', 'SDK initialized');
  });

  instance.on('sdk:destroy', () => {
    log('info', 'SDK destroyed');
    logs.length = 0; // Clear logs on destroy
  });
};
