import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queuePlugin, storagePlugin } from '../../packages/plugins/src/index';
import type { QueuePlugin } from '../../packages/plugins/src/queue';
import type { StoragePlugin } from '../../packages/plugins/src/storage';

describe('Queue + Storage Integration', () => {
  let sdk: SDK & { queue: QueuePlugin; storage: StoragePlugin };

  beforeEach(() => {
    // Clear localStorage before each test
    localStorage.clear();

    const newSdk = new SDK();
    newSdk.use(storagePlugin);
    newSdk.use(queuePlugin);
    sdk = newSdk as SDK & { queue: QueuePlugin; storage: StoragePlugin };
  });

  afterEach(() => {
    sdk.destroy();
    localStorage.clear();
  });

  describe('Persistence', () => {
    it('should persist queue to localStorage when enabled', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null, // Disable auto-flush
          maxSize: null,
        },
      });

      // Add items to queue
      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });
      sdk.queue.add({ event: 'click3' });

      // Check queue was persisted to localStorage
      const persisted = sdk.storage.get('_queue');
      expect(persisted).toBeDefined();
      expect(Array.isArray(persisted)).toBe(true);
      expect(persisted).toHaveLength(3);
      expect(persisted[0]).toMatchObject({
        data: { event: 'click1' },
        retries: 0,
      });
    });

    it('should restore queue from localStorage on init', async () => {
      // First session: Add items
      await sdk.init({
        storage: {
          namespace: '', // Consistent namespace
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });
      expect(sdk.queue.size()).toBe(2);

      // Destroy SDK (simulates page reload)
      sdk.destroy();

      // Second session: Create new SDK
      const tempSdk2 = new SDK();
      tempSdk2.use(storagePlugin);
      tempSdk2.use(queuePlugin);
      const sdk2 = tempSdk2 as SDK & { queue: QueuePlugin; storage: StoragePlugin };

      await sdk2.init({
        storage: {
          namespace: '', // Same namespace
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      // Queue should be restored
      expect(sdk2.queue.size()).toBe(2);

      // Cleanup
      sdk2.destroy();
    });

    it('should clear persisted queue after flush', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      // Add items
      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      // Verify persisted
      expect(sdk.storage.get('_queue')).toHaveLength(2);

      // Flush
      sdk.queue.flush();

      // Persisted queue should be cleared
      expect(sdk.storage.get('_queue')).toBeNull();
    });

    it('should update persisted queue after remove', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      const id1 = sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });
      sdk.queue.add({ event: 'click3' });

      // Remove one item
      sdk.queue.remove(id1);

      // Persisted queue should reflect removal
      const persisted = sdk.storage.get('_queue');
      expect(persisted).toHaveLength(2);
      expect(persisted[0]).toMatchObject({ data: { event: 'click2' } });
    });

    it('should clear persisted queue when queue is cleared', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      // Verify persisted
      expect(sdk.storage.get('_queue')).toHaveLength(2);

      // Clear queue
      sdk.queue.clear();

      // Persisted queue should be cleared
      expect(sdk.storage.get('_queue')).toBeNull();
      expect(sdk.queue.size()).toBe(0);
    });

    it('should not persist queue when disabled', async () => {
      await sdk.init({
        queue: {
          persist: false, // Disabled
          flushInterval: null,
          maxSize: null,
        },
      });

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      // Should NOT be in localStorage
      expect(sdk.storage.get('_queue')).toBeNull();
    });

    it('should handle localStorage errors gracefully', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      // Mock storage.set to throw an error
      const originalSet = sdk.storage.set;
      const errorHandler = vi.fn();
      sdk.on('queue:error', errorHandler);

      sdk.storage.set = vi.fn(() => {
        throw new Error('QuotaExceededError');
      });

      // Add item - should trigger persistQueue which will catch the error
      sdk.queue.add({ event: 'click' });

      // Error should be emitted
      expect(errorHandler).toHaveBeenCalledWith(expect.any(Error));
      expect(errorHandler.mock.calls[0][0].message).toBe('QuotaExceededError');

      // Queue should still function
      expect(sdk.queue.size()).toBe(1);

      // Restore original method
      sdk.storage.set = originalSet;
    });

    it('should handle localStorage restore errors gracefully', async () => {
      // Mock storage.get to throw an error during init
      const originalGet = sdk.storage.get;
      const errorHandler = vi.fn();

      sdk.storage.get = vi.fn(() => {
        throw new Error('SecurityError: localStorage access denied');
      });

      sdk.on('queue:error', errorHandler);

      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      // Error should be emitted during restoration
      expect(errorHandler).toHaveBeenCalledWith(expect.any(Error));
      expect(errorHandler.mock.calls[0][0].message).toContain('SecurityError');

      // Queue should still initialize with empty state
      expect(sdk.queue.size()).toBe(0);

      // Restore original method
      sdk.storage.get = originalGet;

      // Queue should work normally
      sdk.queue.add({ event: 'click' });
      expect(sdk.queue.size()).toBe(1);
    });

    it('should validate restored data is an array', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      // Manually corrupt localStorage with non-array data
      localStorage.setItem('_queue', JSON.stringify({ value: { invalid: 'data' } }));

      // Destroy and recreate
      sdk.destroy();

      const tempSdk2 = new SDK();
      tempSdk2.use(storagePlugin);
      tempSdk2.use(queuePlugin);
      const sdk2 = tempSdk2 as SDK & { queue: QueuePlugin; storage: StoragePlugin };

      await sdk2.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      // Should not restore invalid data (not an array)
      expect(sdk2.queue.size()).toBe(0);

      // Cleanup
      sdk2.destroy();
    });
  });

  describe('Queue + Storage Workflow', () => {
    it('should support offline queueing with persistence', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          maxSize: 10,
          flushInterval: null,
        },
      });

      const flushedBatches: any[] = [];

      sdk.on('queue:flush', ({ items }) => {
        flushedBatches.push(items);
      });

      // Simulate offline: Queue events
      for (let i = 1; i <= 15; i++) {
        sdk.queue.add({ event: 'click', id: i });
      }

      // Should have triggered flush at 10 items
      expect(flushedBatches).toHaveLength(1);
      expect(flushedBatches[0]).toHaveLength(10);

      // Remaining 5 items should be in queue (and persisted)
      expect(sdk.queue.size()).toBe(5);
      const persisted = sdk.storage.get('_queue');
      expect(persisted).toHaveLength(5);
    });

    it('should preserve queue across page reloads with multiple flushes', async () => {
      // Session 1: Add and partially flush
      await sdk.init({
        storage: {
          namespace: '', // Ensure consistent namespace
        },
        queue: {
          persist: true,
          maxSize: 5,
          flushInterval: null,
        },
      });

      // Add 7 items (triggers flush at 5, leaves 2)
      for (let i = 1; i <= 7; i++) {
        sdk.queue.add({ event: 'click', id: i });
      }

      expect(sdk.queue.size()).toBe(2);

      // Simulate page reload
      sdk.destroy();

      // Second session: Restore and continue
      const tempSdk2 = new SDK();
      tempSdk2.use(storagePlugin);
      tempSdk2.use(queuePlugin);
      const sdk2 = tempSdk2 as SDK & { queue: QueuePlugin; storage: StoragePlugin };

      await sdk2.init({
        storage: {
          namespace: '', // Same namespace
        },
        queue: {
          persist: true,
          maxSize: 5,
          flushInterval: null,
        },
      });

      // Should have restored 2 items
      expect(sdk2.queue.size()).toBe(2);

      // Add 3 more (total 5, triggers flush)
      const flushed: any[] = [];
      sdk2.on('queue:flush', ({ items }) => {
        flushed.push(...items);
      });

      sdk2.queue.add({ event: 'click', id: 8 });
      sdk2.queue.add({ event: 'click', id: 9 });
      sdk2.queue.add({ event: 'click', id: 10 });

      // Should have flushed all 5
      expect(flushed).toHaveLength(5);
      expect(sdk2.queue.size()).toBe(0);

      // Cleanup
      sdk2.destroy();
    });
  });

  describe('Storage Backend Options', () => {
    it('should use localStorage backend for persistence', async () => {
      await sdk.init({
        storage: {
          namespace: '',
        },
        queue: {
          persist: true,
          flushInterval: null,
          maxSize: null,
        },
      });

      sdk.queue.add({ event: 'test' });

      // Verify queue is persisted via Storage plugin API
      const persisted = sdk.storage.get('_queue');
      expect(persisted).toBeDefined();
      expect(Array.isArray(persisted)).toBe(true);
      expect(persisted).toHaveLength(1);
      expect(persisted[0].data).toEqual({ event: 'test' });
    });
  });
});
