/**
 * Poll Plugin Tests
 */

import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PollPluginConfig } from './poll';
import { pollPlugin } from './poll';

// Extend SDK type to include poll API
interface SDKWithPoll extends SDK {
  poll: {
    waitFor(condition: () => boolean, options?: any): Promise<boolean>;
    element(selector: string, options?: any): Promise<Element | null>;
    global(path: string, options?: any): Promise<unknown>;
  };
}

describe('Poll Plugin', () => {
  let sdk: SDKWithPoll;

  beforeEach(() => {
    sdk = new SDK() as SDKWithPoll;
    sdk.use(pollPlugin);
  });

  afterEach(() => {
    sdk.destroy();
    vi.useRealTimers();
  });

  describe('waitFor', () => {
    it('should resolve immediately if condition is already true', async () => {
      const condition = () => true;
      const success = await sdk.poll.waitFor(condition);

      expect(success).toBe(true);
    });

    it('should resolve when condition becomes true', async () => {
      let ready = false;

      setTimeout(() => {
        ready = true;
      }, 150);

      const success = await sdk.poll.waitFor(() => ready);

      expect(success).toBe(true);
    });

    it('should timeout if condition never becomes true', async () => {
      const success = await sdk.poll.waitFor(() => false, { timeout: 200 });

      expect(success).toBe(false);
    });

    it('should respect custom interval', async () => {
      vi.useFakeTimers();

      let checks = 0;
      const condition = () => {
        checks++;
        return checks >= 3;
      };

      const promise = sdk.poll.waitFor(condition, {
        interval: 200,
        immediate: false, // Don't check immediately
      });

      // After 400ms, should have checked twice
      vi.advanceTimersByTime(400);
      expect(checks).toBe(2);

      // After 600ms, should have checked 3 times and succeeded
      vi.advanceTimersByTime(200);
      const success = await promise;

      expect(success).toBe(true);
      expect(checks).toBe(3);
    });

    it('should check immediately when immediate=true', async () => {
      const ready = true;
      let checks = 0;

      const condition = () => {
        checks++;
        return ready;
      };

      const success = await sdk.poll.waitFor(condition, { immediate: true });

      expect(success).toBe(true);
      expect(checks).toBe(1); // Only checked once (immediately)
    });

    it('should not check immediately when immediate=false', async () => {
      vi.useFakeTimers();

      const ready = true;
      let checks = 0;

      const condition = () => {
        checks++;
        return ready;
      };

      const promise = sdk.poll.waitFor(condition, {
        immediate: false,
        interval: 100,
      });

      // Should not have checked yet
      expect(checks).toBe(0);

      // After interval, should check
      vi.advanceTimersByTime(100);
      await promise;

      expect(checks).toBe(1);
    });

    it('should handle errors in condition gracefully', async () => {
      let obj: any = null;

      setTimeout(() => {
        obj = { ready: true };
      }, 150);

      // This will throw initially (obj is null)
      const success = await sdk.poll.waitFor(() => obj.ready);

      expect(success).toBe(true);
      // Should not throw, just keep polling
    });

    it('should use default config values', async () => {
      const sdkWithConfig = new SDK({
        poll: {
          timeout: 200,
          interval: 50,
        },
      } as PollPluginConfig) as SDKWithPoll;
      sdkWithConfig.use(pollPlugin);

      vi.useFakeTimers();

      let checks = 0;
      const condition = () => {
        checks++;
        return false;
      };

      const promise = sdkWithConfig.poll.waitFor(condition, { immediate: false });

      // Should timeout after 200ms with 50ms intervals
      vi.advanceTimersByTime(200);
      const success = await promise;

      expect(success).toBe(false);
      expect(checks).toBeGreaterThan(0);

      sdkWithConfig.destroy();
    });
  });

  describe('element', () => {
    beforeEach(() => {
      // Clear document body
      document.body.innerHTML = '';
    });

    it('should return element when it exists', async () => {
      const div = document.createElement('div');
      div.id = 'test';
      document.body.appendChild(div);

      const element = await sdk.poll.element('#test');

      expect(element).not.toBeNull();
      expect(element?.id).toBe('test');
    });

    it('should wait for element to appear', async () => {
      expect(document.querySelector('#test')).toBeNull();

      setTimeout(() => {
        const div = document.createElement('div');
        div.id = 'test';
        document.body.appendChild(div);
      }, 150);

      const element = await sdk.poll.element('#test');

      expect(element).not.toBeNull();
      expect(element?.id).toBe('test');
    });

    it('should return null on timeout', async () => {
      const element = await sdk.poll.element('#nonexistent', { timeout: 200 });

      expect(element).toBeNull();
    });

    it('should work with complex selectors', async () => {
      const div = document.createElement('div');
      div.className = 'modal active';
      div.setAttribute('data-test', 'checkout');
      document.body.appendChild(div);

      const element = await sdk.poll.element('.modal.active[data-test="checkout"]');

      expect(element).not.toBeNull();
      expect(element?.className).toBe('modal active');
    });
  });

  describe('global', () => {
    beforeEach(() => {
      // Clean up global
      delete (globalThis as any).testLib;
      delete (globalThis as any).myApp;
    });

    it('should return value when it exists', async () => {
      (globalThis as any).testLib = { version: '1.0' };

      const lib = await sdk.poll.global('testLib');

      expect(lib).toEqual({ version: '1.0' });
    });

    it('should wait for global to be defined', async () => {
      expect((globalThis as any).testLib).toBeUndefined();

      setTimeout(() => {
        (globalThis as any).testLib = { version: '1.0' };
      }, 150);

      const lib = await sdk.poll.global('testLib');

      expect(lib).toEqual({ version: '1.0' });
    });

    it('should handle nested properties with dot-notation', async () => {
      setTimeout(() => {
        (globalThis as any).myApp = {
          config: {
            ready: true,
            version: '2.0',
          },
        };
      }, 150);

      const ready = await sdk.poll.global('myApp.config.ready');

      expect(ready).toBe(true);
    });

    it('should return null on timeout', async () => {
      const lib = await sdk.poll.global('nonexistent', { timeout: 200 });

      expect(lib).toBeNull();
    });

    it('should handle window prefix', async () => {
      (window as any).jQuery = () => 'jQuery';

      const jQuery = await sdk.poll.global('window.jQuery');

      expect(jQuery).toBeDefined();
      expect(typeof jQuery).toBe('function');

      delete (window as any).jQuery;
    });

    it('should handle deeply nested paths', async () => {
      (globalThis as any).myApp = {
        modules: {
          auth: {
            user: {
              isLoggedIn: true,
            },
          },
        },
      };

      const isLoggedIn = await sdk.poll.global('myApp.modules.auth.user.isLoggedIn');

      expect(isLoggedIn).toBe(true);
    });
  });

  describe('Events', () => {
    it('should emit poll:started event', async () => {
      const handler = vi.fn();
      sdk.on('poll:started', handler);

      await sdk.poll.waitFor(() => true);

      expect(handler).toHaveBeenCalledWith({
        timeout: expect.any(Number),
        interval: expect.any(Number),
        immediate: expect.any(Boolean),
      });
    });

    it('should emit poll:succeeded event', async () => {
      const handler = vi.fn();
      sdk.on('poll:succeeded', handler);

      await sdk.poll.waitFor(() => true);

      expect(handler).toHaveBeenCalledWith({
        tries: expect.any(Number),
        duration: expect.any(Number),
      });
    });

    it('should emit poll:timeout event', async () => {
      const handler = vi.fn();
      sdk.on('poll:timeout', handler);

      await sdk.poll.waitFor(() => false, { timeout: 200 });

      expect(handler).toHaveBeenCalledWith({
        tries: expect.any(Number),
        duration: expect.any(Number),
      });
    });

    it('should emit poll:cleanup on destroy', () => {
      const handler = vi.fn();
      sdk.on('poll:cleanup', handler);

      sdk.destroy();

      expect(handler).toHaveBeenCalled();
    });
  });

  describe('Lifecycle Integration', () => {
    it('should clean up active polls on destroy', () => {
      vi.useFakeTimers();
      const cleanupHandler = vi.fn();
      sdk.on('poll:cleanup', cleanupHandler);

      // Start some active polls (don't await them)
      sdk.poll.waitFor(() => false, { timeout: 10000 });
      sdk.poll.waitFor(() => false, { timeout: 10000 });
      sdk.poll.waitFor(() => false, { timeout: 10000 });

      // Destroy SDK while polls are active
      sdk.destroy();

      // Should emit cleanup event
      expect(cleanupHandler).toHaveBeenCalled();

      vi.useRealTimers();
    });

    it('should not leak memory with multiple polls', async () => {
      const polls: Promise<boolean>[] = [];

      for (let i = 0; i < 10; i++) {
        polls.push(sdk.poll.waitFor(() => false, { timeout: 100 }));
      }

      const results = await Promise.all(polls);

      // All polls should have timed out
      expect(results.every((result) => result === false)).toBe(true);
      expect(results.length).toBe(10);
    });
  });

  describe('Edge Cases', () => {
    it('should handle condition that throws then succeeds', async () => {
      let obj: any = null;

      setTimeout(() => {
        obj = { ready: true };
      }, 150);

      // Will throw initially, then succeed
      const success = await sdk.poll.waitFor(() => obj.ready === true);

      expect(success).toBe(true);
    });

    it('should handle null and undefined in global path', async () => {
      (globalThis as any).myApp = null;

      const result = await sdk.poll.global('myApp.config', { timeout: 200 });

      expect(result).toBeNull();
    });

    it('should handle empty selector', async () => {
      const element = await sdk.poll.element('', { timeout: 200 });

      expect(element).toBeNull();
    });

    it('should handle very short timeout', async () => {
      const success = await sdk.poll.waitFor(() => false, { timeout: 1 });

      expect(success).toBe(false);
    });

    it('should handle concurrent polls independently', async () => {
      let counter1 = 0;
      let counter2 = 0;

      setTimeout(() => {
        counter1 = 1;
      }, 100);
      setTimeout(() => {
        counter2 = 1;
      }, 200);

      const [result1, result2] = await Promise.all([
        sdk.poll.waitFor(() => counter1 === 1),
        sdk.poll.waitFor(() => counter2 === 1),
      ]);

      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });
  });

  describe('Real-World Scenarios', () => {
    it('should wait for jQuery to load', async () => {
      setTimeout(() => {
        (window as any).jQuery = (_selector: string) => ({ hide: () => {}, show: () => {} });
      }, 150);

      const jQuery = await sdk.poll.global('window.jQuery');

      expect(jQuery).toBeDefined();
      expect(typeof jQuery).toBe('function');

      delete (window as any).jQuery;
    });

    it('should wait for Google Analytics', async () => {
      setTimeout(() => {
        (window as any).gtag = () => {};
      }, 150);

      const gtag = await sdk.poll.global('window.gtag');

      expect(gtag).toBeDefined();

      delete (window as any).gtag;
    });

    it('should wait for modal to appear before showing widget', async () => {
      setTimeout(() => {
        const modal = document.createElement('div');
        modal.id = 'checkout-modal';
        document.body.appendChild(modal);
      }, 150);

      const modal = await sdk.poll.element('#checkout-modal');

      expect(modal).not.toBeNull();

      // Now we can show widget
      const widget = document.createElement('div');
      widget.id = 'exit-intent-widget';
      modal?.appendChild(widget);

      expect(document.querySelector('#exit-intent-widget')).not.toBeNull();
    });

    it('should wait for complex app initialization', async () => {
      setTimeout(() => {
        (globalThis as any).myApp = {
          config: { loaded: true },
          modules: { initialized: true },
          ready: true,
        };
      }, 150);

      const success = await sdk.poll.waitFor(() => {
        const app = (globalThis as any).myApp;
        return app?.config?.loaded && app.modules?.initialized && app.ready === true;
      });

      expect(success).toBe(true);
    });
  });
});
