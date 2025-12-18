import { SDK } from '@lytics/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import queuePlugin, { type QueuePlugin } from './queue';

interface SDKWithQueue extends SDK {
  queue: QueuePlugin;
}

describe('Queue Plugin', () => {
  let sdk: SDKWithQueue;

  beforeEach(() => {
    sdk = new SDK() as SDKWithQueue;
    sdk.use(queuePlugin);
    vi.useFakeTimers();
  });

  afterEach(() => {
    sdk.destroy();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('Basic Operations', () => {
    it('should add items to queue', async () => {
      await sdk.init();

      const id1 = sdk.queue.add({ event: 'click' });
      const id2 = sdk.queue.add({ event: 'pageview' });

      expect(sdk.queue.size()).toBe(2);
      expect(id1).toMatch(/^\d+-[a-z0-9]+$/);
      expect(id2).toMatch(/^\d+-[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });

    it('should emit queue:add event', async () => {
      await sdk.init();

      const handler = vi.fn();
      sdk.on('queue:add', handler);

      const id = sdk.queue.add({ event: 'click' });

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({
        id,
        data: { event: 'click' },
        timestamp: expect.any(Number),
        retries: 0,
      });
    });

    it('should remove items from queue', async () => {
      await sdk.init();

      const id1 = sdk.queue.add({ event: 'click' });
      const _id2 = sdk.queue.add({ event: 'pageview' });

      expect(sdk.queue.size()).toBe(2);

      const removed = sdk.queue.remove(id1);
      expect(removed).toBe(true);
      expect(sdk.queue.size()).toBe(1);
    });

    it('should return false when removing non-existent item', async () => {
      await sdk.init();

      const removed = sdk.queue.remove('non-existent');
      expect(removed).toBe(false);
    });

    it('should clear all items', async () => {
      await sdk.init();

      sdk.queue.add({ event: 'click' });
      sdk.queue.add({ event: 'pageview' });
      expect(sdk.queue.size()).toBe(2);

      sdk.queue.clear();
      expect(sdk.queue.size()).toBe(0);
    });

    it('should return queue size', async () => {
      await sdk.init();

      expect(sdk.queue.size()).toBe(0);

      sdk.queue.add({ event: 'click' });
      expect(sdk.queue.size()).toBe(1);

      sdk.queue.add({ event: 'pageview' });
      expect(sdk.queue.size()).toBe(2);

      sdk.queue.clear();
      expect(sdk.queue.size()).toBe(0);
    });
  });

  describe('Auto-Flush (Size-Based)', () => {
    it('should auto-flush when maxSize reached', async () => {
      await sdk.init({
        queue: {
          maxSize: 3,
          flushInterval: null, // Disable time-based
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });
      expect(handler).not.toHaveBeenCalled();

      sdk.queue.add({ event: 'click3' }); // Triggers flush
      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({
        items: expect.arrayContaining([
          expect.objectContaining({ data: { event: 'click1' } }),
          expect.objectContaining({ data: { event: 'click2' } }),
          expect.objectContaining({ data: { event: 'click3' } }),
        ]),
      });
      expect(sdk.queue.size()).toBe(0);
    });

    it('should not auto-flush if maxSize is null', async () => {
      await sdk.init({
        queue: {
          maxSize: null,
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      for (let i = 0; i < 100; i++) {
        sdk.queue.add({ event: `click${i}` });
      }

      expect(handler).not.toHaveBeenCalled();
      expect(sdk.queue.size()).toBe(100);
    });
  });

  describe('Auto-Flush (Time-Based)', () => {
    it('should auto-flush after flushInterval', async () => {
      await sdk.init({
        queue: {
          maxSize: 100, // High enough to not trigger
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      expect(handler).not.toHaveBeenCalled();

      vi.advanceTimersByTime(5000);

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({
        items: expect.arrayContaining([
          expect.objectContaining({ data: { event: 'click1' } }),
          expect.objectContaining({ data: { event: 'click2' } }),
        ]),
      });
      expect(sdk.queue.size()).toBe(0);
    });

    it('should not auto-flush if flushInterval is null', async () => {
      await sdk.init({
        queue: {
          maxSize: 100,
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click' });

      vi.advanceTimersByTime(10000);

      expect(handler).not.toHaveBeenCalled();
      expect(sdk.queue.size()).toBe(1);
    });

    it('should not flush empty queue on timer', async () => {
      await sdk.init({
        queue: {
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      vi.advanceTimersByTime(5000);

      expect(handler).not.toHaveBeenCalled();
    });

    it('should continue flushing on subsequent intervals', async () => {
      await sdk.init({
        queue: {
          maxSize: 100,
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      // First batch
      sdk.queue.add({ event: 'click1' });
      vi.advanceTimersByTime(5000);
      expect(handler).toHaveBeenCalledTimes(1);

      // Second batch
      sdk.queue.add({ event: 'click2' });
      vi.advanceTimersByTime(5000);
      expect(handler).toHaveBeenCalledTimes(2);
    });
  });

  describe('Manual Flush', () => {
    it('should flush manually', async () => {
      await sdk.init({
        queue: {
          maxSize: 100,
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      sdk.queue.flush();

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({
        items: expect.arrayContaining([
          expect.objectContaining({ data: { event: 'click1' } }),
          expect.objectContaining({ data: { event: 'click2' } }),
        ]),
      });
      expect(sdk.queue.size()).toBe(0);
    });

    it('should not flush empty queue', async () => {
      await sdk.init();

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.flush();

      expect(handler).not.toHaveBeenCalled();
    });

    it('should not flush while already flushing', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      // Start first flush
      sdk.queue.flush();

      // Try second flush immediately (should be ignored)
      sdk.queue.flush();

      // Should only flush once
      expect(handler).toHaveBeenCalledOnce();
    });
  });

  describe('Size Limit (FIFO)', () => {
    it('should drop oldest item when maxQueueSize reached', async () => {
      await sdk.init({
        queue: {
          maxSize: null,
          flushInterval: null,
          maxQueueSize: 3,
        },
      });

      const errorHandler = vi.fn();
      sdk.on('queue:error', errorHandler);

      const id1 = sdk.queue.add({ event: 'click1' });
      const id2 = sdk.queue.add({ event: 'click2' });
      const id3 = sdk.queue.add({ event: 'click3' });
      expect(sdk.queue.size()).toBe(3);

      // Adding 4th item should drop the oldest
      const id4 = sdk.queue.add({ event: 'click4' });
      expect(sdk.queue.size()).toBe(3);
      expect(errorHandler).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'Queue size limit reached, dropping oldest item',
        })
      );

      // Verify oldest was dropped
      expect(sdk.queue.remove(id1)).toBe(false); // Already dropped
      expect(sdk.queue.remove(id2)).toBe(true); // Still there
      expect(sdk.queue.remove(id3)).toBe(true); // Still there
      expect(sdk.queue.remove(id4)).toBe(true); // Still there
    });
  });

  describe('Configuration', () => {
    it('should update configuration at runtime', async () => {
      await sdk.init({
        queue: {
          maxSize: 10,
          flushInterval: 5000,
        },
      });

      sdk.queue.configure({
        maxSize: 5,
        flushInterval: 3000,
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      // Test new maxSize
      for (let i = 0; i < 5; i++) {
        sdk.queue.add({ event: `click${i}` });
      }
      expect(handler).toHaveBeenCalledOnce();

      // Test new flushInterval
      sdk.queue.add({ event: 'click' });
      vi.advanceTimersByTime(3000);
      expect(handler).toHaveBeenCalledTimes(2);
    });

    it('should restart timer when flushInterval changes', async () => {
      await sdk.init({
        queue: {
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });

      // Change interval
      sdk.queue.configure({ flushInterval: 2000 });

      // New interval triggers first flush
      vi.advanceTimersByTime(2000);
      expect(handler).toHaveBeenCalledOnce(); // Flush at 2s

      // Add another item
      sdk.queue.add({ event: 'click2' });

      // New interval triggers second flush
      vi.advanceTimersByTime(2000);
      expect(handler).toHaveBeenCalledTimes(2); // Flush at 4s (2s after previous)
    });

    it('should stop timer when flushInterval set to null', async () => {
      await sdk.init({
        queue: {
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.configure({ flushInterval: null });

      sdk.queue.add({ event: 'click' });
      vi.advanceTimersByTime(10000);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle errors in flush handlers gracefully', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      const flushHandler = vi.fn(() => {
        throw new Error('Flush failed');
      });

      sdk.on('queue:flush', flushHandler);

      sdk.queue.add({ event: 'click' });

      // Should not throw
      expect(() => sdk.queue.flush()).not.toThrow();

      // Handler was called
      expect(flushHandler).toHaveBeenCalledOnce();

      // Queue was cleared (error doesn't prevent flush)
      expect(sdk.queue.size()).toBe(0);
    });

    it('should continue processing after handler error', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      const errorHandler = vi.fn(() => {
        throw new Error('Handler 1 failed');
      });
      const successHandler = vi.fn();

      sdk.on('queue:flush', errorHandler);
      sdk.on('queue:flush', successHandler);

      sdk.queue.add({ event: 'click' });

      sdk.queue.flush();

      // Both handlers were called
      expect(errorHandler).toHaveBeenCalledOnce();
      expect(successHandler).toHaveBeenCalledOnce();

      // Queue was cleared
      expect(sdk.queue.size()).toBe(0);
    });
  });

  describe('Lifecycle Integration', () => {
    it('should start auto-flush on init', async () => {
      await sdk.init({
        queue: {
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click' });
      vi.advanceTimersByTime(5000);

      expect(handler).toHaveBeenCalledOnce();
    });

    it('should stop auto-flush on destroy', async () => {
      await sdk.init({
        queue: {
          flushInterval: 5000,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click' });

      sdk.destroy();

      vi.advanceTimersByTime(10000);

      // Should flush once on destroy, but not on timer after
      expect(handler).toHaveBeenCalledOnce();
    });

    it('should flush remaining items on destroy', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      sdk.destroy();

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({
        items: expect.arrayContaining([
          expect.objectContaining({ data: { event: 'click1' } }),
          expect.objectContaining({ data: { event: 'click2' } }),
        ]),
      });
    });
  });

  describe('Page Unload', () => {
    it('should flush on beforeunload', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      // Simulate page unload
      window.dispatchEvent(new Event('beforeunload'));

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith({
        items: expect.arrayContaining([
          expect.objectContaining({ data: { event: 'click1' } }),
          expect.objectContaining({ data: { event: 'click2' } }),
        ]),
      });
    });

    it('should not flush empty queue on beforeunload', async () => {
      await sdk.init();

      const handler = vi.fn();
      sdk.on('queue:flush', handler);

      window.dispatchEvent(new Event('beforeunload'));

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle adds during flush', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      const handler = vi.fn();
      sdk.on('queue:flush', ({ items }) => {
        handler(items);
        // Add new item during flush
        sdk.queue.add({ event: 'added-during-flush' });
      });

      sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      sdk.queue.flush();

      expect(handler).toHaveBeenCalledOnce();
      expect(handler).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({ data: { event: 'click1' } }),
          expect.objectContaining({ data: { event: 'click2' } }),
        ])
      );

      // New item should be in queue
      expect(sdk.queue.size()).toBe(1);
    });

    it('should handle remove during flush', async () => {
      await sdk.init({
        queue: {
          flushInterval: null,
        },
      });

      let itemId: string;

      sdk.on('queue:flush', () => {
        // Try to remove during flush (should not affect flushed items)
        sdk.queue.remove(itemId);
      });

      itemId = sdk.queue.add({ event: 'click1' });
      sdk.queue.add({ event: 'click2' });

      sdk.queue.flush();

      // Queue should be empty (flush succeeded, remove had no effect)
      expect(sdk.queue.size()).toBe(0);
    });
  });

  describe('Item Metadata', () => {
    it('should include timestamp in queue items', async () => {
      await sdk.init();

      const before = Date.now();
      const handler = vi.fn();
      sdk.on('queue:add', handler);

      sdk.queue.add({ event: 'click' });
      const after = Date.now();

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          timestamp: expect.any(Number),
        })
      );

      const item = handler.mock.calls[0][0];
      expect(item.timestamp).toBeGreaterThanOrEqual(before);
      expect(item.timestamp).toBeLessThanOrEqual(after);
    });

    it('should initialize retry count to 0', async () => {
      await sdk.init();

      const handler = vi.fn();
      sdk.on('queue:add', handler);

      sdk.queue.add({ event: 'click' });

      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          retries: 0,
        })
      );
    });
  });
});
