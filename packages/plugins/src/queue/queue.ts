import type { Config, PluginFunction, SDK } from '@prosdevlab/sdk-kit';

/**
 * Queue item with metadata
 */
export interface QueueItem {
  id: string;
  data: unknown;
  timestamp: number;
  retries: number;
}

/**
 * Queue configuration options
 */
export interface QueueConfig {
  maxSize?: number; // Max items before auto-flush (default: 20)
  flushInterval?: number | null; // Auto-flush interval in ms (default: 5000, null = disabled)
  persist?: boolean; // Persist to storage (default: false)
  maxRetries?: number; // Max retry attempts (default: 3)
  maxQueueSize?: number; // Max queue size before FIFO (default: 1000)
}

/**
 * Queue plugin configuration
 */
export interface QueuePluginConfig {
  queue?: QueueConfig;
}

/**
 * Queue plugin API
 */
export interface QueuePlugin {
  add(data: unknown): string;
  remove(id: string): boolean;
  flush(): void;
  clear(): void;
  size(): number;
  configure(config: QueueConfig): void;
}

/**
 * Internal queue state
 */
interface QueueState {
  items: QueueItem[];
  config: Required<QueueConfig>;
  flushTimer: ReturnType<typeof setInterval> | null;
  isFlushing: boolean;
}

/**
 * Generate unique ID for queue items
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Queue Plugin
 *
 * Provides event batching and queuing with automatic flushing.
 *
 * Features:
 * - Dual-trigger auto-flush (time + size)
 * - Optional persistence (via Storage plugin)
 * - Retry count tracking
 * - Size limit with FIFO
 * - Page unload auto-flush
 * - Lifecycle integration
 *
 * Events emitted:
 * - 'queue:add' with item: QueueItem
 * - 'queue:flush' with items: QueueItem[]
 * - 'queue:error' with error: Error
 *
 * @example
 * ```typescript
 * import { SDK } from '@prosdevlab/sdk-kit';
 * import queuePlugin from '@prosdevlab/sdk-kit-plugins/queue';
 *
 * const sdk = new SDK();
 * sdk.use(queuePlugin);
 *
 * await sdk.init({
 *   queue: {
 *     maxSize: 20,
 *     flushInterval: 5000,
 *     persist: true
 *   }
 * });
 *
 * // Add events
 * sdk.queue.add({ event: 'click', button: 'signup' });
 *
 * // Listen for flush
 * sdk.on('queue:flush', async ({ items }) => {
 *   await sdk.transport.send({
 *     url: 'https://api.example.com/batch',
 *     data: { events: items }
 *   });
 * });
 * ```
 */
const queuePlugin: PluginFunction = (plugin, instance, config): void => {
  plugin.ns('queue');

  // Default configuration
  plugin.defaults({
    queue: {
      maxSize: 20,
      flushInterval: 5000,
      persist: false,
      maxRetries: 3,
      maxQueueSize: 1000,
    },
  });

  // Internal state (will be initialized on sdk:init)
  const state: QueueState = {
    items: [],
    config: {
      maxSize: 20,
      flushInterval: 5000,
      persist: false,
      maxRetries: 3,
      maxQueueSize: 1000,
    },
    flushTimer: null,
    isFlushing: false,
  };

  /**
   * Persist queue to storage
   */
  function persistQueue(): void {
    if (!state.config.persist) return;

    try {
      const storage = (instance as any).storage;
      if (storage && typeof storage.set === 'function') {
        storage.set('_queue', state.items, { backend: 'localStorage' });
      }
    } catch (error) {
      plugin.emit('queue:error', error);
    }
  }

  /**
   * Restore queue from storage
   */
  function restoreQueue(): void {
    if (!state.config.persist) return;

    try {
      const storage = (instance as any).storage;
      if (storage && typeof storage.get === 'function') {
        const restored = storage.get('_queue', { backend: 'localStorage' });
        if (Array.isArray(restored)) {
          state.items = restored;
        }
      }
    } catch (error) {
      plugin.emit('queue:error', error);
    }
  }

  /**
   * Clear persisted queue
   */
  function clearPersistedQueue(): void {
    if (!state.config.persist) return;

    try {
      const storage = (instance as any).storage;
      if (storage && typeof storage.remove === 'function') {
        storage.remove('_queue', { backend: 'localStorage' });
      }
    } catch (error) {
      plugin.emit('queue:error', error);
    }
  }

  /**
   * Start auto-flush timer
   */
  function startAutoFlush(): void {
    if (
      state.flushTimer ||
      state.config.flushInterval === null ||
      state.config.flushInterval <= 0
    ) {
      return;
    }

    state.flushTimer = setInterval(() => {
      if (state.items.length > 0 && !state.isFlushing) {
        flush('interval');
      }
    }, state.config.flushInterval);
  }

  /**
   * Stop auto-flush timer
   */
  function stopAutoFlush(): void {
    if (state.flushTimer) {
      clearInterval(state.flushTimer);
      state.flushTimer = null;
    }
  }

  /**
   * Add item to queue
   */
  function add(data: unknown): string {
    const item: QueueItem = {
      id: generateId(),
      data,
      timestamp: Date.now(),
      retries: 0,
    };

    // Push item first
    state.items.push(item);

    // Log item addition (never log the data itself for privacy)
    plugin.log?.('debug', 'Item added to queue', {
      queueSize: state.items.length,
    });

    // Check size limit (FIFO) - drop oldest if over limit
    if (state.items.length > state.config.maxQueueSize) {
      plugin.log?.('warn', 'Queue full, evicting oldest item', {
        maxSize: state.config.maxQueueSize,
      });
      state.items.shift(); // Remove oldest
      plugin.emit('queue:error', new Error('Queue size limit reached, dropping oldest item'));
    }

    plugin.emit('queue:add', item);

    // Persist if enabled
    if (state.config.persist) {
      persistQueue();
    }

    // Auto-flush if size limit reached
    if (
      state.config.maxSize !== null &&
      state.config.maxSize > 0 &&
      state.items.length >= state.config.maxSize
    ) {
      flush('size');
    }

    return item.id;
  }

  /**
   * Remove item from queue
   */
  function remove(id: string): boolean {
    const index = state.items.findIndex((item) => item.id === id);
    if (index === -1) return false;

    state.items.splice(index, 1);

    // Persist if enabled
    if (state.config.persist) {
      persistQueue();
    }

    return true;
  }

  /**
   * Flush queue
   */
  function flush(trigger: 'manual' | 'size' | 'interval' = 'manual'): void {
    if (state.items.length === 0 || state.isFlushing) return;

    const startTime = Date.now();
    const count = state.items.length;

    // Log flush start with trigger info (never log item data for privacy)
    const logData: Record<string, unknown> = { trigger, count };
    if (trigger === 'size') {
      logData.threshold = state.config.maxSize;
    }

    plugin.log?.(trigger === 'manual' ? 'info' : 'debug', 'Flushing queue', logData);

    state.isFlushing = true;

    const items = [...state.items];
    state.items = [];

    try {
      // Emit flush event (consumers handle sending)
      // Note: We don't catch errors here because event handlers are called
      // via the emitter which already handles errors. If an error occurs,
      // the emitter will log it but won't throw.
      plugin.emit('queue:flush', { items });

      // Clear persisted queue after flush
      if (state.config.persist) {
        clearPersistedQueue();
      }

      const duration = Date.now() - startTime;
      plugin.log?.('debug', 'Queue flushed', { count, duration });
    } catch (error) {
      plugin.log?.('error', 'Flush failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
        count,
      });
      throw error;
    } finally {
      state.isFlushing = false;
    }
  }

  /**
   * Clear queue
   */
  function clear(): void {
    state.items = [];

    if (state.config.persist) {
      clearPersistedQueue();
    }
  }

  /**
   * Get queue size
   */
  function size(): number {
    return state.items.length;
  }

  /**
   * Configure queue
   */
  function configure(newConfig: QueueConfig): void {
    const oldFlushInterval = state.config.flushInterval;

    // Update config
    state.config = {
      ...state.config,
      ...newConfig,
    };

    // Restart auto-flush if interval changed
    if (newConfig.flushInterval !== undefined && newConfig.flushInterval !== oldFlushInterval) {
      stopAutoFlush();
      if (state.config.flushInterval !== null) {
        startAutoFlush();
      }
    }
  }

  /**
   * Page unload handler
   */
  function handleUnload(): void {
    if (state.items.length > 0) {
      // Synchronous flush for page unload
      const items = [...state.items];
      state.items = [];
      plugin.emit('queue:flush', { items });
    }
  }

  // Expose public API
  plugin.expose({
    queue: {
      add,
      remove,
      flush,
      clear,
      size,
      configure,
    },
  });

  // Lifecycle: Initialize
  instance.on('sdk:init', () => {
    // Read config from SDK config instance
    const maxSize = config.get('queue.maxSize');
    const flushInterval = config.get('queue.flushInterval');
    const persist = config.get('queue.persist');
    const maxRetries = config.get('queue.maxRetries');
    const maxQueueSize = config.get('queue.maxQueueSize');

    // Update state config with values from SDK config
    state.config = {
      maxSize: maxSize !== undefined ? maxSize : 20,
      flushInterval: flushInterval !== undefined ? flushInterval : 5000,
      persist: persist !== undefined ? persist : false,
      maxRetries: maxRetries !== undefined ? maxRetries : 3,
      maxQueueSize: maxQueueSize !== undefined ? maxQueueSize : 1000,
    };

    restoreQueue();
    startAutoFlush();

    // Add page unload handler
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', handleUnload);
    }
  });

  // Lifecycle: Cleanup
  instance.on('sdk:destroy', () => {
    stopAutoFlush();

    // Remove page unload handler
    if (typeof window !== 'undefined') {
      window.removeEventListener('beforeunload', handleUnload);
    }

    // Flush remaining items (but preserve if persistence is enabled)
    if (state.items.length > 0) {
      if (state.config.persist) {
        // Don't flush - preserve queue for next session
        persistQueue();
      } else {
        // No persistence - flush is last chance to send
        flush('manual');
      }
    }
  });
};

export default queuePlugin;
