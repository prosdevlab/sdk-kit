/**
 * Poll Plugin
 *
 * Wait for external scripts, DOM elements, or custom conditions with a clean promise-based API.
 */

import type { PluginFunction } from '@prosdevlab/sdk-kit';

export interface PollOptions {
  timeout?: number; // Max time to wait in milliseconds (default: 5000)
  interval?: number; // Check interval in milliseconds (default: 100)
  immediate?: boolean; // Check immediately before first interval (default: true)
}

export type PollCondition = () => boolean;

export interface PollPlugin {
  waitFor(condition: PollCondition, options?: PollOptions): Promise<boolean>;
  element(selector: string, options?: PollOptions): Promise<Element | null>;
  global(path: string, options?: PollOptions): Promise<unknown>;
}

export interface PollPluginConfig {
  poll?: {
    timeout?: number;
    interval?: number;
    immediate?: boolean;
  };
}

/**
 * Poll Plugin
 *
 * Provides utilities for waiting on asynchronous conditions like external scripts,
 * DOM elements, or custom predicates.
 *
 * @example
 * ```typescript
 * const sdk = new SDK({ poll: { timeout: 10000 } });
 * sdk.use(pollPlugin);
 *
 * // Wait for condition
 * const success = await sdk.poll.waitFor(() => window.jQuery);
 *
 * // Wait for DOM element
 * const modal = await sdk.poll.element('#checkout-modal');
 *
 * // Wait for global variable
 * const lib = await sdk.poll.global('window.dataLayer');
 * ```
 */
export const pollPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('poll');

  // Set default configuration
  plugin.defaults({
    poll: {
      timeout: 5000, // 5 seconds
      interval: 100, // 100ms
      immediate: true, // Check immediately
    },
  });

  // Get config values
  const getTimeout = (): number => config.get('poll.timeout') ?? 5000;
  const getInterval = (): number => config.get('poll.interval') ?? 100;
  const getImmediate = (): boolean => config.get('poll.immediate') ?? true;

  // Track active polls for cleanup
  const activePolls = new Set<ReturnType<typeof setInterval>>();

  /**
   * Core polling logic
   *
   * Repeatedly checks a condition until it returns true or timeout is reached.
   *
   * @param condition - Function that returns true when condition is met
   * @param options - Polling options (timeout, interval, immediate)
   * @returns Promise that resolves to true if condition met, false if timeout
   */
  async function waitFor(condition: PollCondition, options?: PollOptions): Promise<boolean> {
    const timeout = options?.timeout ?? getTimeout();
    const interval = options?.interval ?? getInterval();
    const immediate = options?.immediate ?? getImmediate();

    const startTime = Date.now();

    // Emit started event
    plugin.emit('poll:started', { timeout, interval, immediate });

    // Immediate check
    if (immediate) {
      try {
        if (condition()) {
          plugin.emit('poll:succeeded', { tries: 0, duration: 0 });
          return true;
        }
      } catch (_error) {
        // Condition threw error - continue polling
        // This is expected when checking properties that don't exist yet
      }
    }

    // Promise-based polling
    return new Promise((resolve) => {
      let tries = 0;

      const timer = setInterval(() => {
        tries++;

        try {
          // Check condition
          if (condition()) {
            clearInterval(timer);
            activePolls.delete(timer);
            const duration = Date.now() - startTime;
            plugin.emit('poll:succeeded', { tries, duration });
            resolve(true);
            return;
          }
        } catch (_error) {
          // Condition threw error - keep polling
          // Common when checking nested properties: window.myApp.config.ready
        }

        // Check timeout
        if (Date.now() - startTime >= timeout) {
          clearInterval(timer);
          activePolls.delete(timer);
          const duration = Date.now() - startTime;
          plugin.emit('poll:timeout', { tries, duration });
          resolve(false);
        }
      }, interval);

      // Track for cleanup
      activePolls.add(timer);
    });
  }

  /**
   * Wait for a DOM element to appear
   *
   * Convenience method for polling document.querySelector.
   *
   * @param selector - CSS selector
   * @param options - Polling options
   * @returns Promise that resolves to the element or null if timeout
   */
  async function element(selector: string, options?: PollOptions): Promise<Element | null> {
    const success = await waitFor(() => document.querySelector(selector) !== null, options);

    return success ? document.querySelector(selector) : null;
  }

  /**
   * Wait for a global variable to be defined
   *
   * Convenience method for polling window properties with dot-notation support.
   *
   * @param path - Dot-notation path (e.g., 'window.jQuery', 'window.dataLayer.push')
   * @param options - Polling options
   * @returns Promise that resolves to the value or null if timeout
   */
  async function global(path: string, options?: PollOptions): Promise<unknown> {
    let value: unknown = null;

    const success = await waitFor(() => {
      // Traverse dot-notation path
      const parts = path.split('.');
      let obj: any = globalThis;

      for (const part of parts) {
        if (obj == null || !(part in obj)) {
          return false;
        }
        obj = obj[part];
      }

      // Found it!
      value = obj;
      return obj !== undefined;
    }, options);

    return success ? value : null;
  }

  // Expose public API
  plugin.expose({
    poll: {
      waitFor,
      element,
      global,
    },
  });

  // Lifecycle integration
  instance.on('sdk:destroy', () => {
    // Clear all active polls
    for (const timer of activePolls) {
      clearInterval(timer);
    }
    activePolls.clear();
    plugin.emit('poll:cleanup', { cleared: activePolls.size });
  });
};
