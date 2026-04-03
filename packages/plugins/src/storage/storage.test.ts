/**
 * Storage Plugin Tests
 */

import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LogEntry } from '../logging/logging';
import { loggingPlugin } from '../logging/logging';
import type { StoragePluginConfig } from './storage';
import { storagePlugin } from './storage';

// Extend SDK type to include storage API
interface SDKWithStorage extends SDK {
  storage: {
    set<T>(key: string, value: T, options?: any): void;
    get<T>(key: string, options?: any): T | null;
    remove(key: string, options?: any): void;
    clear(options?: any): void;
    isSupported(backend?: string): boolean;
  };
}

describe('Storage Plugin', () => {
  let sdk: SDKWithStorage;

  beforeEach(() => {
    // Clear all storage before each test
    localStorage.clear();
    sessionStorage.clear();
    // Clear cookies
    document.cookie.split(';').forEach((cookie) => {
      const name = cookie.split('=')[0].trim();
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/`;
    });

    // Create SDK with storage plugin
    sdk = new SDK() as SDKWithStorage;
    sdk.use(storagePlugin);
  });

  afterEach(() => {
    sdk.destroy();
  });

  describe('Basic Operations', () => {
    it('should set and get a string value', () => {
      sdk.storage.set('name', 'Alice');
      expect(sdk.storage.get('name')).toBe('Alice');
    });

    it('should set and get an object value', () => {
      const user = { id: 123, name: 'Bob', email: 'bob@example.com' };
      sdk.storage.set('user', user);
      expect(sdk.storage.get('user')).toEqual(user);
    });

    it('should set and get an array value', () => {
      const items = [1, 2, 3, 4, 5];
      sdk.storage.set('items', items);
      expect(sdk.storage.get('items')).toEqual(items);
    });

    it('should return null for non-existent key', () => {
      expect(sdk.storage.get('nonexistent')).toBeNull();
    });

    it('should remove a value', () => {
      sdk.storage.set('temp', 'value');
      expect(sdk.storage.get('temp')).toBe('value');

      sdk.storage.remove('temp');
      expect(sdk.storage.get('temp')).toBeNull();
    });

    it('should clear all values', () => {
      sdk.storage.set('key1', 'value1');
      sdk.storage.set('key2', 'value2');
      sdk.storage.set('key3', 'value3');

      sdk.storage.clear();

      expect(sdk.storage.get('key1')).toBeNull();
      expect(sdk.storage.get('key2')).toBeNull();
      expect(sdk.storage.get('key3')).toBeNull();
    });
  });

  describe('TTL / Expiration', () => {
    it('should expire values after TTL', () => {
      // Set value with 1 second TTL
      sdk.storage.set('expiring', 'value', { ttl: 1 });

      // Should exist immediately
      expect(sdk.storage.get('expiring')).toBe('value');

      // Fast-forward time by 2 seconds
      vi.useFakeTimers();
      vi.advanceTimersByTime(2000);

      // Should be expired
      expect(sdk.storage.get('expiring')).toBeNull();

      vi.useRealTimers();
    });

    it('should not expire values without TTL', () => {
      sdk.storage.set('permanent', 'value');

      // Fast-forward time
      vi.useFakeTimers();
      vi.advanceTimersByTime(10000);

      // Should still exist
      expect(sdk.storage.get('permanent')).toBe('value');

      vi.useRealTimers();
    });

    it('should use default TTL from config', () => {
      // Create SDK with default TTL
      const sdkWithTTL = new SDK({
        storage: { ttl: 1 },
      } as StoragePluginConfig) as SDKWithStorage;
      sdkWithTTL.use(storagePlugin);

      sdkWithTTL.storage.set('expiring', 'value');

      // Should exist immediately
      expect(sdkWithTTL.storage.get('expiring')).toBe('value');

      // Fast-forward time
      vi.useFakeTimers();
      vi.advanceTimersByTime(2000);

      // Should be expired
      expect(sdkWithTTL.storage.get('expiring')).toBeNull();

      vi.useRealTimers();
      sdkWithTTL.destroy();
    });
  });

  describe('Namespace', () => {
    it('should isolate values by namespace', () => {
      sdk.storage.set('key', 'value1', { namespace: 'app1' });
      sdk.storage.set('key', 'value2', { namespace: 'app2' });

      expect(sdk.storage.get('key', { namespace: 'app1' })).toBe('value1');
      expect(sdk.storage.get('key', { namespace: 'app2' })).toBe('value2');
    });

    it('should use default namespace from config', () => {
      const sdkWithNS = new SDK({
        storage: { namespace: 'myapp' },
      } as StoragePluginConfig) as SDKWithStorage;
      sdkWithNS.use(storagePlugin);

      sdkWithNS.storage.set('key', 'value');

      // Should be stored with namespace
      expect(sdkWithNS.storage.get('key')).toBe('value');

      // Should not be accessible without namespace
      expect(sdk.storage.get('key')).toBeNull();

      sdkWithNS.destroy();
    });

    it('should remove values from correct namespace', () => {
      sdk.storage.set('key', 'value1', { namespace: 'app1' });
      sdk.storage.set('key', 'value2', { namespace: 'app2' });

      sdk.storage.remove('key', { namespace: 'app1' });

      expect(sdk.storage.get('key', { namespace: 'app1' })).toBeNull();
      expect(sdk.storage.get('key', { namespace: 'app2' })).toBe('value2');
    });
  });

  describe('Backends', () => {
    it('should use localStorage backend by default', () => {
      sdk.storage.set('key', 'value');

      // Should be in localStorage
      const raw = localStorage.getItem('key');
      expect(raw).toBeTruthy();
      if (raw) {
        expect(JSON.parse(raw).value).toBe('value');
      }
    });

    it('should use sessionStorage backend', () => {
      sdk.storage.set('key', 'value', { backend: 'sessionStorage' });

      // Should be in sessionStorage
      const raw = sessionStorage.getItem('key');
      expect(raw).toBeTruthy();
      if (raw) {
        expect(JSON.parse(raw).value).toBe('value');
      }

      // Should not be in localStorage
      expect(localStorage.getItem('key')).toBeNull();
    });

    it('should use cookie backend', () => {
      sdk.storage.set('key', 'value', { backend: 'cookie' });

      // Should be retrievable
      expect(sdk.storage.get('key', { backend: 'cookie' })).toBe('value');
    });

    it('should use memory backend', () => {
      sdk.storage.set('key', 'value', { backend: 'memory' });

      // Should be retrievable
      expect(sdk.storage.get('key', { backend: 'memory' })).toBe('value');

      // Should not be in localStorage
      expect(localStorage.getItem('key')).toBeNull();
    });

    it('should check backend support', () => {
      expect(sdk.storage.isSupported('localStorage')).toBe(true);
      expect(sdk.storage.isSupported('sessionStorage')).toBe(true);
      expect(sdk.storage.isSupported('memory')).toBe(true);
      // Cookie support depends on environment
    });
  });

  describe('Cookie Options', () => {
    it('should set cookie with custom path', () => {
      sdk.storage.set('key', 'value', { backend: 'cookie', path: '/custom' });

      // Should be retrievable
      expect(sdk.storage.get('key', { backend: 'cookie' })).toBe('value');
    });

    it('should set cookie with TTL', () => {
      sdk.storage.set('key', 'value', { backend: 'cookie', ttl: 3600 });

      // Should be retrievable
      expect(sdk.storage.get('key', { backend: 'cookie' })).toBe('value');
    });

    it('should set secure cookie', () => {
      sdk.storage.set('key', 'value', { backend: 'cookie', secure: true });

      // Should be retrievable
      expect(sdk.storage.get('key', { backend: 'cookie' })).toBe('value');
    });

    it('should set cookie with sameSite', () => {
      sdk.storage.set('key', 'value', { backend: 'cookie', sameSite: 'strict' });

      // Should be retrievable
      expect(sdk.storage.get('key', { backend: 'cookie' })).toBe('value');
    });
  });

  describe('Events', () => {
    it('should emit storage:set event', () => {
      const handler = vi.fn();
      sdk.on('storage:set', handler);

      sdk.storage.set('key', 'value');

      expect(handler).toHaveBeenCalledWith({
        key: 'key',
        value: 'value',
        backend: 'localStorage',
      });
    });

    it('should emit storage:get event', () => {
      const handler = vi.fn();
      sdk.storage.set('key', 'value');

      sdk.on('storage:get', handler);
      sdk.storage.get('key');

      expect(handler).toHaveBeenCalledWith({
        key: 'key',
        backend: 'localStorage',
      });
    });

    it('should emit storage:remove event', () => {
      const handler = vi.fn();
      sdk.storage.set('key', 'value');

      sdk.on('storage:remove', handler);
      sdk.storage.remove('key');

      expect(handler).toHaveBeenCalledWith({
        key: 'key',
        backend: 'localStorage',
      });
    });

    it('should emit storage:clear event', () => {
      const handler = vi.fn();
      sdk.on('storage:clear', handler);

      sdk.storage.clear();

      expect(handler).toHaveBeenCalledWith({
        backend: 'localStorage',
      });
    });

    it('should emit storage:expired event', () => {
      const handler = vi.fn();
      sdk.on('storage:expired', handler);

      sdk.storage.set('key', 'value', { ttl: 1 });

      // Fast-forward time
      vi.useFakeTimers();
      vi.advanceTimersByTime(2000);

      // Try to get expired value
      sdk.storage.get('key');

      expect(handler).toHaveBeenCalledWith({
        key: 'key',
        backend: 'localStorage',
      });

      vi.useRealTimers();
    });
  });

  describe('Error Handling', () => {
    it('should handle corrupted JSON gracefully', () => {
      // Mock console.warn to suppress expected error message
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Manually set corrupted data
      localStorage.setItem('corrupted', 'not-valid-json');

      // Should return null and not throw
      expect(sdk.storage.get('corrupted')).toBeNull();

      // Should have removed the corrupted value
      expect(localStorage.getItem('corrupted')).toBeNull();

      // Verify warning was called
      expect(warnSpy).toHaveBeenCalledWith('Failed to parse stored value:', expect.any(Error));

      // Restore console.warn
      warnSpy.mockRestore();
    });

    it('should fallback to memory when localStorage is full', () => {
      // Mock console.warn to suppress expected error message
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Mock localStorage.setItem to throw quota exceeded error
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = vi.fn(() => {
        throw new Error('QuotaExceededError');
      });

      // Should not throw (falls back to memory internally)
      expect(() => {
        sdk.storage.set('key', 'value');
      }).not.toThrow();

      // Restore original
      Storage.prototype.setItem = originalSetItem;
      warnSpy.mockRestore();
    });
  });

  describe('Complex Values', () => {
    it('should handle nested objects', () => {
      const complex = {
        user: {
          id: 123,
          profile: {
            name: 'Alice',
            settings: {
              theme: 'dark',
              notifications: true,
            },
          },
        },
      };

      sdk.storage.set('complex', complex);
      expect(sdk.storage.get('complex')).toEqual(complex);
    });

    it('should handle null values', () => {
      sdk.storage.set('nullable', null);
      expect(sdk.storage.get('nullable')).toBeNull();
    });

    it('should handle boolean values', () => {
      sdk.storage.set('bool-true', true);
      sdk.storage.set('bool-false', false);

      expect(sdk.storage.get('bool-true')).toBe(true);
      expect(sdk.storage.get('bool-false')).toBe(false);
    });

    it('should handle number values', () => {
      sdk.storage.set('int', 42);
      sdk.storage.set('float', 3.14);
      sdk.storage.set('zero', 0);

      expect(sdk.storage.get('int')).toBe(42);
      expect(sdk.storage.get('float')).toBe(3.14);
      expect(sdk.storage.get('zero')).toBe(0);
    });
  });

  describe('Lifecycle Integration', () => {
    it('should log warning on sdk:ready if backend is not supported', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Mock localStorage to be unsupported
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new Error('localStorage is disabled');
      };

      // Create new SDK and init to trigger sdk:ready
      const testSdk = new SDK() as SDKWithStorage;
      testSdk.use(storagePlugin);
      testSdk.init();

      // Should have logged warning about fallback
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining("Storage backend 'localStorage' is not supported")
      );

      // Restore
      Storage.prototype.setItem = originalSetItem;
      warnSpy.mockRestore();
      testSdk.destroy();
    });

    it('should not log warning on sdk:ready if backend is supported', () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Create new SDK and init to trigger sdk:ready
      const testSdk = new SDK() as SDKWithStorage;
      testSdk.use(storagePlugin);
      testSdk.init();

      // Should NOT have logged warning (localStorage is supported in jsdom)
      expect(warnSpy).not.toHaveBeenCalledWith(expect.stringContaining('Storage backend'));

      warnSpy.mockRestore();
      testSdk.destroy();
    });
  });

  describe('Logging Integration', () => {
    interface SDKWithLogging extends SDK {
      logging: {
        onLog: (handler: (entry: LogEntry) => void) => void;
      };
      storage: {
        set<T>(key: string, value: T, options?: any): void;
        get<T>(key: string, options?: any): T | null;
        remove(key: string, options?: any): void;
        clear(options?: any): void;
      };
    }

    it('should log operations when logging plugin is loaded', async () => {
      const testSdk = new SDK({
        logging: { level: 'trace' },
      }) as SDKWithLogging;

      // Load logging plugin FIRST, then storage
      testSdk.use(loggingPlugin);
      testSdk.use(storagePlugin);
      await testSdk.init();

      const logs: LogEntry[] = [];
      testSdk.logging.onLog((entry) => logs.push(entry));

      // Test set() - should log at debug level
      testSdk.storage.set('testKey', 'testValue');
      const setLog = logs.find((l) => l.namespace === 'storage' && l.message === 'Setting value');
      expect(setLog).toBeDefined();
      expect(setLog?.level).toBe('debug');
      expect(setLog?.data).toMatchObject({
        key: 'testKey',
        backend: 'localStorage',
        ttl: null,
      });

      // Test get() hit - should log at trace level
      logs.length = 0;
      testSdk.storage.get('testKey');
      const getLog = logs.find((l) => l.namespace === 'storage' && l.message === 'Cache hit');
      expect(getLog).toBeDefined();
      expect(getLog?.level).toBe('trace');
      expect(getLog?.data).toMatchObject({
        key: 'testKey',
        backend: 'localStorage',
      });

      // Test get() miss - should log at trace level
      logs.length = 0;
      testSdk.storage.get('nonexistent');
      const missLog = logs.find((l) => l.namespace === 'storage' && l.message === 'Cache miss');
      expect(missLog).toBeDefined();
      expect(missLog?.level).toBe('trace');

      // Test remove() - should log at debug level
      logs.length = 0;
      testSdk.storage.remove('testKey');
      const removeLog = logs.find(
        (l) => l.namespace === 'storage' && l.message === 'Removing value'
      );
      expect(removeLog).toBeDefined();
      expect(removeLog?.level).toBe('debug');

      // Test clear() - should log at info level
      logs.length = 0;
      testSdk.storage.clear();
      const clearLog = logs.find(
        (l) => l.namespace === 'storage' && l.message === 'Clearing storage'
      );
      expect(clearLog).toBeDefined();
      expect(clearLog?.level).toBe('info');
      expect(clearLog?.data).toMatchObject({
        backend: 'localStorage',
        namespace: null,
      });

      testSdk.destroy();
    });

    it('should log backend initialization', async () => {
      const testSdk = new SDK({
        logging: { level: 'debug' },
        storage: { backend: 'memory' }, // Use memory backend to ensure fresh initialization
      }) as SDKWithLogging;

      testSdk.use(loggingPlugin);
      testSdk.use(storagePlugin);

      // Set up log capture BEFORE init
      const logs: LogEntry[] = [];
      testSdk.logging.onLog((entry) => logs.push(entry));

      await testSdk.init();

      // Trigger backend initialization by using storage for the first time
      testSdk.storage.set('key', 'value');

      // Give event handlers time to process
      await new Promise((resolve) => setTimeout(resolve, 10));

      const initLog = logs.find(
        (l) => l.namespace === 'storage' && l.message === 'Storage backend initialized'
      );
      expect(initLog).toBeDefined();
      expect(initLog?.data).toMatchObject({ backend: 'memory' });

      testSdk.destroy();
    });

    it('should never log sensitive data (values)', async () => {
      const testSdk = new SDK({
        logging: { level: 'trace' },
      }) as SDKWithLogging;

      testSdk.use(loggingPlugin);
      testSdk.use(storagePlugin);
      await testSdk.init();

      const logs: LogEntry[] = [];
      testSdk.logging.onLog((entry) => logs.push(entry));

      // Set sensitive data
      const sensitiveData = {
        password: 'secret123',
        creditCard: '4111111111111111',
        ssn: '123-45-6789',
      };

      testSdk.storage.set('credentials', sensitiveData);
      testSdk.storage.get('credentials');

      // Verify logs don't contain sensitive values
      const allLogsStr = JSON.stringify(logs);
      expect(allLogsStr).not.toContain('secret123');
      expect(allLogsStr).not.toContain('4111111111111111');
      expect(allLogsStr).not.toContain('123-45-6789');

      // But should contain metadata
      expect(allLogsStr).toContain('credentials');
      expect(allLogsStr).toContain('localStorage');

      testSdk.destroy();
    });

    it('should work without logging plugin (graceful degradation)', async () => {
      const testSdk = new SDK() as SDKWithStorage;
      testSdk.use(storagePlugin); // No logging plugin
      await testSdk.init();

      // Should not throw errors
      expect(() => {
        testSdk.storage.set('key', 'value');
        testSdk.storage.get('key');
        testSdk.storage.remove('key');
        testSdk.storage.clear();
      }).not.toThrow();

      testSdk.destroy();
    });

    it('should log TTL in set() operations', async () => {
      const testSdk = new SDK({
        logging: { level: 'debug' },
      }) as SDKWithLogging;

      testSdk.use(loggingPlugin);
      testSdk.use(storagePlugin);
      await testSdk.init();

      const logs: LogEntry[] = [];
      testSdk.logging.onLog((entry) => logs.push(entry));

      // Set value with TTL
      testSdk.storage.set('expiring', 'value', { ttl: 3600 });

      const setLog = logs.find((l) => l.namespace === 'storage' && l.message === 'Setting value');
      expect(setLog?.data).toMatchObject({
        key: 'expiring',
        backend: 'localStorage',
        ttl: 3600,
      });

      testSdk.destroy();
    });

    it('should log namespace in clear() operations', async () => {
      const testSdk = new SDK({
        logging: { level: 'info' },
      }) as SDKWithLogging;

      testSdk.use(loggingPlugin);
      testSdk.use(storagePlugin);
      await testSdk.init();

      const logs: LogEntry[] = [];
      testSdk.logging.onLog((entry) => logs.push(entry));

      // Clear with namespace
      testSdk.storage.clear({ namespace: 'myapp' });

      const clearLog = logs.find(
        (l) => l.namespace === 'storage' && l.message === 'Clearing storage'
      );
      expect(clearLog?.data).toMatchObject({
        backend: 'localStorage',
        namespace: 'myapp',
      });

      testSdk.destroy();
    });

    it('should log backend unavailability', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Mock localStorage to be unsupported
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new Error('localStorage is disabled');
      };

      const testSdk = new SDK({
        logging: { level: 'warn' },
      }) as SDKWithLogging;

      testSdk.use(loggingPlugin);
      testSdk.use(storagePlugin);

      const logs: LogEntry[] = [];
      testSdk.logging.onLog((entry) => logs.push(entry));

      await testSdk.init();

      const fallbackLog = logs.find(
        (l) =>
          l.namespace === 'storage' && l.message === 'Storage backend unavailable, using fallback'
      );
      expect(fallbackLog).toBeDefined();
      expect(fallbackLog?.level).toBe('warn');
      expect(fallbackLog?.data).toMatchObject({
        requested: 'localStorage',
        fallback: 'memory',
      });

      // Restore
      Storage.prototype.setItem = originalSetItem;
      warnSpy.mockRestore();
      testSdk.destroy();
    });
  });
});
