/**
 * Logging Plugin Tests
 */

import type { Plugin } from '@prosdevlab/sdk-kit';
import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type LogEntry, type LoggingPlugin, loggingPlugin } from './logging.js';

interface SDKWithLogging extends SDK {
  logging: LoggingPlugin;
}

describe('Logging Plugin', () => {
  let sdk: SDKWithLogging;
  let consoleSpies: {
    debug: ReturnType<typeof vi.spyOn>;
    info: ReturnType<typeof vi.spyOn>;
    warn: ReturnType<typeof vi.spyOn>;
    error: ReturnType<typeof vi.spyOn>;
  };

  beforeEach(() => {
    // Spy on console methods
    consoleSpies = {
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
      info: vi.spyOn(console, 'info').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
    };
  });

  afterEach(() => {
    sdk?.destroy?.();
    // Restore console methods
    for (const spy of Object.values(consoleSpies)) {
      spy.mockRestore();
    }
  });

  describe('API Surface', () => {
    it('should expose logging API', async () => {
      const newSdk = new SDK();
      newSdk.use(loggingPlugin);
      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      expect(sdk.logging).toBeDefined();
      expect(sdk.logging.logger).toBeDefined();
      expect(sdk.logging.child).toBeInstanceOf(Function);
      expect(sdk.logging.onLog).toBeInstanceOf(Function);
    });

    it('should provide log() capability to plugins', async () => {
      const newSdk = new SDK();
      newSdk.use(loggingPlugin);

      let hasLogCapability = false;
      newSdk.use((plugin) => {
        plugin.ns('test');
        hasLogCapability = plugin.hasCapability('log');
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      expect(hasLogCapability).toBe(true);
    });
  });

  describe('Log Levels', () => {
    beforeEach(async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'trace' },
      });
      newSdk.use(loggingPlugin);
      await newSdk.init();
      sdk = newSdk as SDKWithLogging;
    });

    it('should log debug messages', () => {
      sdk.logging.logger.debug({ namespace: 'test' }, 'Debug message');
      expect(consoleSpies.debug).toHaveBeenCalled();
    });

    it('should log info messages', () => {
      sdk.logging.logger.info({ namespace: 'test' }, 'Info message');
      expect(consoleSpies.info).toHaveBeenCalled();
    });

    it('should log warn messages', () => {
      sdk.logging.logger.warn({ namespace: 'test' }, 'Warn message');
      expect(consoleSpies.warn).toHaveBeenCalled();
    });

    it('should log error messages', () => {
      sdk.logging.logger.error({ namespace: 'test' }, 'Error message');
      expect(consoleSpies.error).toHaveBeenCalled();
    });

    it('should log trace messages', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'trace' },
      });
      newSdk.use(loggingPlugin);

      let testPlugin: Plugin | undefined;
      newSdk.use((plugin) => {
        plugin.ns('test');
        testPlugin = plugin;
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      testPlugin?.log?.('trace', 'Trace message');
      expect(consoleSpies.debug).toHaveBeenCalled();
    });

    it('should log fatal messages', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'trace' },
      });
      newSdk.use(loggingPlugin);

      let testPlugin: Plugin | undefined;
      newSdk.use((plugin) => {
        plugin.ns('test');
        testPlugin = plugin;
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      testPlugin?.log?.('fatal', 'Fatal message');
      expect(consoleSpies.error).toHaveBeenCalled();
    });
  });

  describe('Log Level Filtering', () => {
    it('should filter logs below minimum level', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'warn' },
      });
      newSdk.use(loggingPlugin);

      let testPlugin: Plugin | undefined;
      newSdk.use((plugin) => {
        plugin.ns('test');
        testPlugin = plugin;
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      // Debug and info should be filtered
      testPlugin?.log?.('debug', 'Debug message');
      testPlugin?.log?.('info', 'Info message');
      expect(consoleSpies.debug).not.toHaveBeenCalled();
      expect(consoleSpies.info).not.toHaveBeenCalled();

      // Warn and error should pass through
      testPlugin?.log?.('warn', 'Warn message');
      testPlugin?.log?.('error', 'Error message');
      expect(consoleSpies.warn).toHaveBeenCalled();
      expect(consoleSpies.error).toHaveBeenCalled();
    });

    it('should allow all logs when level is trace', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'trace' },
      });
      newSdk.use(loggingPlugin);

      let testPlugin: Plugin | undefined;
      newSdk.use((plugin) => {
        plugin.ns('test');
        testPlugin = plugin;
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      testPlugin?.log?.('debug', 'Debug message');
      testPlugin?.log?.('info', 'Info message');
      testPlugin?.log?.('warn', 'Warn message');
      testPlugin?.log?.('error', 'Error message');

      expect(consoleSpies.debug).toHaveBeenCalled();
      expect(consoleSpies.info).toHaveBeenCalled();
      expect(consoleSpies.warn).toHaveBeenCalled();
      expect(consoleSpies.error).toHaveBeenCalled();
    });
  });

  describe('Configuration', () => {
    it('should respect enabled flag', async () => {
      const newSdk = new SDK({
        logging: { enabled: false },
      });
      newSdk.use(loggingPlugin);

      let testPlugin: Plugin | undefined;
      newSdk.use((plugin) => {
        plugin.ns('test');
        testPlugin = plugin;
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      testPlugin?.log?.('info', 'Test message');
      expect(consoleSpies.info).not.toHaveBeenCalled();
    });

    it('should use default level of info', async () => {
      const newSdk = new SDK({
        logging: { enabled: true },
      });
      newSdk.use(loggingPlugin);

      let testPlugin: Plugin | undefined;
      newSdk.use((plugin) => {
        plugin.ns('test');
        testPlugin = plugin;
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      // Debug should be filtered (below default 'info')
      testPlugin?.log?.('debug', 'Debug message');
      expect(consoleSpies.debug).not.toHaveBeenCalled();

      // Info should pass through
      testPlugin?.log?.('info', 'Info message');
      expect(consoleSpies.info).toHaveBeenCalled();
    });
  });

  describe('Namespace Injection', () => {
    beforeEach(async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);
      await newSdk.init();
      sdk = newSdk as SDKWithLogging;
    });

    it('should inject calling plugin namespace', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);

      newSdk.use((plugin) => {
        plugin.ns('storage');
        plugin.log?.('info', 'Storage initialized');
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      // Check that namespace was included
      const calls = consoleSpies.info.mock.calls;
      expect(calls.length).toBeGreaterThan(0);

      // Find the call with 'Storage initialized' message
      const storageCall = calls.find((call) => {
        const logData = call[0];
        return logData && typeof logData === 'object' && logData.namespace === 'storage';
      });

      expect(storageCall).toBeDefined();
    });

    it('should use different namespaces for different plugins', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);

      newSdk.use((plugin) => {
        plugin.ns('pluginA');
        plugin.log?.('info', 'Plugin A message');
      });

      newSdk.use((plugin) => {
        plugin.ns('pluginB');
        plugin.log?.('info', 'Plugin B message');
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      const calls = consoleSpies.info.mock.calls;

      const pluginACalls = calls.filter((call) => {
        const logData = call[0];
        return logData && typeof logData === 'object' && logData.namespace === 'pluginA';
      });

      const pluginBCalls = calls.filter((call) => {
        const logData = call[0];
        return logData && typeof logData === 'object' && logData.namespace === 'pluginB';
      });

      expect(pluginACalls.length).toBeGreaterThan(0);
      expect(pluginBCalls.length).toBeGreaterThan(0);
    });

    it('should use "sdk" namespace when no namespace is set', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);

      newSdk.use((plugin) => {
        // Don't set namespace
        plugin.log?.('info', 'No namespace message');
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      const calls = consoleSpies.info.mock.calls;
      const sdkCall = calls.find((call) => {
        const logData = call[0];
        return logData && typeof logData === 'object' && logData.namespace === 'sdk';
      });

      expect(sdkCall).toBeDefined();
    });
  });

  describe('Event Emission', () => {
    beforeEach(async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);
      await newSdk.init();
      sdk = newSdk as SDKWithLogging;
    });

    it('should emit log:entry events', (done) => {
      const entries: LogEntry[] = [];

      sdk.logging.onLog((entry) => {
        entries.push(entry);

        if (entries.length === 1) {
          expect(entry.level).toBe('info');
          expect(entry.message).toBe('Test message');
          expect(entry.namespace).toBe('sdk');
          expect(entry.timestamp).toBeTypeOf('number');
          done();
        }
      });

      sdk.logging.logger.info({ namespace: 'sdk' }, 'Test message');
    });

    it('should emit events for all log levels', (done) => {
      const entries: LogEntry[] = [];

      sdk.logging.onLog((entry) => {
        entries.push(entry);

        // Wait for all 4 events
        if (entries.length === 4) {
          const levels = entries.map((e) => e.level);
          expect(levels).toContain('debug');
          expect(levels).toContain('info');
          expect(levels).toContain('warn');
          expect(levels).toContain('error');
          done();
        }
      });

      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);

      newSdk.use((plugin) => {
        plugin.ns('test');
        plugin.log?.('debug', 'Debug');
        plugin.log?.('info', 'Info');
        plugin.log?.('warn', 'Warn');
        plugin.log?.('error', 'Error');
      });

      newSdk.init();
    });

    it('should include structured data in events', (done) => {
      const testData = { key: 'value', count: 42 };

      sdk.logging.onLog((entry) => {
        expect(entry.data).toEqual(testData);
        done();
      });

      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);

      newSdk.use((plugin) => {
        plugin.ns('test');
        plugin.log?.('info', 'Test message', testData);
      });

      newSdk.init();
    });
  });

  describe('Child Loggers', () => {
    beforeEach(async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);
      await newSdk.init();
      sdk = newSdk as SDKWithLogging;
    });

    it('should create child loggers', () => {
      const childLogger = sdk.logging.child({ requestId: '123' });
      expect(childLogger).toBeDefined();
    });

    it('should include child context in logs', () => {
      const childLogger = sdk.logging.child({ requestId: '123', userId: '456' });
      childLogger.info('Child log message');

      expect(consoleSpies.info).toHaveBeenCalled();
      const calls = consoleSpies.info.mock.calls;

      const childCall = calls.find((call) => {
        const logData = call[0];
        return (
          logData &&
          typeof logData === 'object' &&
          logData.requestId === '123' &&
          logData.userId === '456'
        );
      });

      expect(childCall).toBeDefined();
    });
  });

  describe('Plugin Integration', () => {
    it('should work with multiple plugins using log()', async () => {
      const newSdk = new SDK({
        logging: { enabled: true, level: 'debug' },
      });
      newSdk.use(loggingPlugin);

      const messages: string[] = [];

      newSdk.use((plugin) => {
        plugin.ns('storage');
        plugin.log?.('info', 'Storage initialized');
        messages.push('storage');
      });

      newSdk.use((plugin) => {
        plugin.ns('transport');
        plugin.log?.('info', 'Transport initialized');
        messages.push('transport');
      });

      newSdk.use((plugin) => {
        plugin.ns('queue');
        plugin.log?.('info', 'Queue initialized');
        messages.push('queue');
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      expect(messages).toEqual(['storage', 'transport', 'queue']);
      expect(consoleSpies.info).toHaveBeenCalledTimes(3);
    });

    it('should handle optional chaining when logging not available', async () => {
      const newSdk = new SDK();
      // Don't load logging plugin

      let error: Error | undefined;
      try {
        newSdk.use((plugin) => {
          plugin.ns('test');
          // Should not throw due to optional chaining
          plugin.log?.('info', 'This should not crash');
        });
        await newSdk.init();
      } catch (e) {
        error = e as Error;
      }

      expect(error).toBeUndefined();
    });

    it('should allow plugins to check for logging capability', async () => {
      const newSdk = new SDK();
      newSdk.use(loggingPlugin);

      let hasLogging = false;
      newSdk.use((plugin) => {
        plugin.ns('test');
        if (plugin.hasCapability('log')) {
          hasLogging = true;
          plugin.log?.('info', 'Logging is available');
        }
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      expect(hasLogging).toBe(true);
    });
  });

  describe('Load Order', () => {
    it('should require logging plugin to be loaded before other plugins can use it', async () => {
      const newSdk = new SDK();

      let canLog = false;
      newSdk.use((plugin) => {
        plugin.ns('early');
        canLog = plugin.hasCapability('log');
      });

      newSdk.use(loggingPlugin);

      let canLogAfter = false;
      newSdk.use((plugin) => {
        plugin.ns('late');
        canLogAfter = plugin.hasCapability('log');
      });

      await newSdk.init();
      sdk = newSdk as SDKWithLogging;

      expect(canLog).toBe(false);
      expect(canLogAfter).toBe(true);
    });
  });
});
