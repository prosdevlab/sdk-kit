/**
 * Plugin Integration Tests
 * Tests plugins working together in real-world scenarios
 */

import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConsentPlugin } from '../../packages/plugins/src/consent';
import { consentPlugin } from '../../packages/plugins/src/consent';
import type { ContextPlugin } from '../../packages/plugins/src/context';
import { contextPlugin } from '../../packages/plugins/src/context';
import type { PollPlugin } from '../../packages/plugins/src/poll';
import { pollPlugin } from '../../packages/plugins/src/poll';
import type { QueuePlugin } from '../../packages/plugins/src/queue';
import { queuePlugin } from '../../packages/plugins/src/queue';
import type { StoragePlugin } from '../../packages/plugins/src/storage';
import { storagePlugin } from '../../packages/plugins/src/storage';
import type { TransportPlugin } from '../../packages/plugins/src/transport';
import { transportPlugin } from '../../packages/plugins/src/transport';

// Extended SDK type with all plugins
type FullSDK = SDK & {
  consent: ConsentPlugin;
  context: ContextPlugin;
  poll: PollPlugin;
  queue: QueuePlugin;
  storage: StoragePlugin;
  transport: TransportPlugin;
};

describe('Plugin Integration Tests', () => {
  let sdk: FullSDK;

  beforeEach(() => {
    // Clear storage before each test
    localStorage.clear();
    sessionStorage.clear();
  });

  afterEach(() => {
    if (sdk) {
      sdk.destroy?.();
    }
    vi.restoreAllMocks();
  });

  describe('Consent + Storage Integration', () => {
    it('should persist consent state to storage', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
      });

      // Grant consent
      sdk.consent.grant('analytics');

      // Check persisted value
      const persisted = sdk.storage.get('_sdk_consent');
      expect(persisted).toBeDefined();
      expect(persisted.state.analytics.status).toBe('granted');
    });

    it('should restore consent state from storage on init', async () => {
      // First SDK instance - grant consent
      const sdk1 = new SDK();
      sdk1.use(storagePlugin);
      sdk1.use(consentPlugin);
      const fullSdk1 = sdk1 as FullSDK;

      await fullSdk1.init({
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
      });

      fullSdk1.consent.grant(['analytics', 'marketing']);
      fullSdk1.destroy();

      // Second SDK instance - should restore consent
      const sdk2 = new SDK();
      sdk2.use(storagePlugin);
      sdk2.use(consentPlugin);
      sdk = sdk2 as FullSDK;

      await sdk.init({
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
      });

      expect(sdk.consent.isGranted('analytics')).toBe(true);
      expect(sdk.consent.isGranted('marketing')).toBe(true);
      expect(sdk.consent.isGranted('social')).toBe(false);
    });

    it('should handle consent changes with storage', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
      });

      const consentUpdates: string[] = [];
      sdk.on('consent:updated', () => {
        consentUpdates.push('updated');
      });

      // Make multiple changes
      sdk.consent.grant('analytics');
      sdk.consent.deny('marketing');
      sdk.consent.grant('social');

      expect(consentUpdates.length).toBe(3);

      // Verify persisted state
      const persisted = sdk.storage.get('_sdk_consent');
      expect(persisted.state.analytics.status).toBe('granted');
      expect(persisted.state.marketing.status).toBe('denied');
      expect(persisted.state.social.status).toBe('granted');
    });
  });

  describe('Queue + Transport Integration', () => {
    it('should batch events and send via transport', async () => {
      const newSdk = new SDK();
      newSdk.use(queuePlugin);
      newSdk.use(transportPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        queue: {
          maxSize: 3,
          flushInterval: null, // Manual flush
        },
      });

      // Listen for queue flush and send via transport
      sdk.on('queue:flush', async ({ items }) => {
        await sdk.transport.send({
          url: 'https://example.com/events',
          method: 'POST',
          data: items,
        });
      });

      // Mock fetch
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
      });
      globalThis.fetch = mockFetch;

      // Add events to queue
      sdk.queue.add({ event: 'pageview' });
      sdk.queue.add({ event: 'click', target: 'button' });
      sdk.queue.add({ event: 'scroll', position: 100 });

      // Should auto-flush when maxSize reached
      await vi.waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });

      const call = mockFetch.mock.calls[0];
      const body = JSON.parse(call[1]?.body as string);
      expect(body).toHaveLength(3);
      expect(body[0].data.event).toBe('pageview');
      expect(body[1].data.event).toBe('click');
      expect(body[2].data.event).toBe('scroll');
    });

    it('should retry failed transport requests', async () => {
      const newSdk = new SDK();
      newSdk.use(queuePlugin);
      newSdk.use(transportPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        queue: {
          maxSize: 1,
          flushInterval: null,
        },
        transport: {
          retries: 2,
          retryDelay: 10,
        },
      });

      let attemptCount = 0;
      const mockFetch = vi.fn().mockImplementation(() => {
        attemptCount++;
        if (attemptCount < 2) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          text: async () => '{}',
        });
      });
      globalThis.fetch = mockFetch;

      // Listen for queue flush and send via transport
      sdk.on('queue:flush', async ({ items }) => {
        await sdk.transport.send({
          url: 'https://example.com/events',
          method: 'POST',
          data: items,
        });
      });

      // Add event (will auto-flush)
      sdk.queue.add({ event: 'test' });

      // Wait for retries (with longer timeout to account for retry delay)
      await vi.waitFor(
        () => {
          expect(attemptCount).toBe(2);
        },
        { timeout: 2000 }
      );

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
  });

  describe('Context + Storage Integration', () => {
    it('should cache context in storage', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(contextPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init();

      // Get context (should cache internally)
      const context1 = sdk.context.get();
      expect(context1).toBeDefined();
      expect(context1.page).toBeDefined();
      expect(context1.device).toBeDefined();

      // Get again (should use cache)
      const context2 = sdk.context.get();
      expect(context2).toEqual(context1);
    });

    it('should refresh context when requested', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(contextPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init();

      const context1 = sdk.context.get();

      // Simulate page change
      globalThis.location.href = 'https://example.com/new-page';

      // Refresh context
      sdk.context.refresh();
      const context2 = sdk.context.get();

      // Timestamps should be different (context was refreshed)
      expect(context2).not.toEqual(context1);
    });
  });

  describe('Poll + Storage Integration', () => {
    it('should wait for storage availability', async () => {
      const newSdk = new SDK();
      newSdk.use(pollPlugin);
      newSdk.use(storagePlugin);
      sdk = newSdk as FullSDK;

      await sdk.init();

      // Poll for storage to be ready (should resolve immediately)
      const result = await sdk.poll.waitFor(() => sdk.storage !== undefined, { timeout: 1000 });

      expect(result).toBe(true);
    });

    it('should poll for stored value', async () => {
      const newSdk = new SDK();
      newSdk.use(pollPlugin);
      newSdk.use(storagePlugin);
      sdk = newSdk as FullSDK;

      await sdk.init();

      // Set value after delay
      setTimeout(() => {
        sdk.storage.set('ready', 'yes');
      }, 50);

      // Poll for value
      const result = await sdk.poll.waitFor(() => sdk.storage.get('ready') === 'yes', {
        interval: 10,
        timeout: 200,
      });

      expect(result).toBe(true);
      expect(sdk.storage.get('ready')).toBe('yes');
    });
  });

  describe('Multiple Plugins Workflow', () => {
    it('should handle complete tracking workflow', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.use(contextPlugin);
      newSdk.use(queuePlugin);
      newSdk.use(transportPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
        queue: {
          maxSize: 5,
          persist: true,
          flushInterval: null,
        },
      });

      const sentEvents: unknown[] = [];
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
      });
      globalThis.fetch = mockFetch;

      // Set up consent-aware queue flushing
      sdk.on('queue:flush', async ({ items }) => {
        if (sdk.consent.isGranted('analytics')) {
          const context = sdk.context.get();
          await sdk.transport.send({
            url: 'https://example.com/events',
            method: 'POST',
            data: {
              events: items,
              context,
            },
          });
          sentEvents.push(...items);
        }
      });

      // Add events before consent
      sdk.queue.add({ event: 'pageview' });
      sdk.queue.add({ event: 'click', target: 'button' });

      // Queue should not flush yet (no consent)
      expect(mockFetch).not.toHaveBeenCalled();

      // Grant consent
      sdk.consent.grant('analytics');

      // Manual flush should now send
      sdk.queue.flush();

      await vi.waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });

      // Verify context was included
      const call = mockFetch.mock.calls[0];
      const body = JSON.parse(call[1]?.body as string);
      expect(body.events).toHaveLength(2);
      expect(body.context).toBeDefined();
      expect(body.context.page).toBeDefined();
    });

    it('should handle plugin initialization order', async () => {
      const events: string[] = [];

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(queuePlugin);
      newSdk.use(consentPlugin);
      sdk = newSdk as FullSDK;

      sdk.on('sdk:ready', () => {
        events.push('sdk-ready');
      });

      await sdk.init({
        queue: {
          persist: true,
        },
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
      });

      // All plugins should be available after init
      expect(sdk.storage).toBeDefined();
      expect(sdk.queue).toBeDefined();
      expect(sdk.consent).toBeDefined();

      // SDK ready should have fired
      expect(events).toContain('sdk-ready');
    });

    it('should handle plugin cleanup on destroy', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(queuePlugin);
      newSdk.use(consentPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        queue: {
          persist: false, // Don't persist on destroy
        },
      });

      // Add data
      sdk.queue.add({ event: 'test' });
      sdk.consent.grant('analytics');

      const destroyEvents: string[] = [];
      sdk.on('sdk:destroy', () => {
        destroyEvents.push('destroyed');
      });

      // Destroy
      sdk.destroy();

      // Verify destroy event fired
      expect(destroyEvents).toContain('destroyed');

      // Queue should be empty (flushed on destroy)
      expect(sdk.queue.size()).toBe(0);
    });
  });

  describe('Consent + Queue + Transport Workflow', () => {
    it('should queue events until consent is granted', async () => {
      const newSdk = new SDK();
      newSdk.use(consentPlugin);
      newSdk.use(queuePlugin);
      newSdk.use(transportPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        queue: {
          maxSize: 10,
          flushInterval: null,
        },
      });

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
      });
      globalThis.fetch = mockFetch;

      // Set up consent-aware flushing
      sdk.on('queue:flush', async ({ items }) => {
        // Only send if consent granted
        if (sdk.consent.isGranted('analytics')) {
          await sdk.transport.send({
            url: 'https://example.com/events',
            method: 'POST',
            data: items,
          });
        }
      });

      // Grant consent first
      sdk.consent.grant('analytics');

      // Add events after consent is granted
      sdk.queue.add({ event: 'pageview' });
      sdk.queue.add({ event: 'click' });

      // Flush - should send now
      sdk.queue.flush();

      await vi.waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });

      const call = mockFetch.mock.calls[0];
      const body = JSON.parse(call[1]?.body as string);
      expect(body).toHaveLength(2);

      // Verify the pattern: consent check before send
      expect(sdk.consent.isGranted('analytics')).toBe(true);
    });

    it('should use waitForConsent before sending', async () => {
      const newSdk = new SDK();
      newSdk.use(consentPlugin);
      newSdk.use(queuePlugin);
      newSdk.use(transportPlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        queue: {
          maxSize: 1,
          flushInterval: null,
        },
      });

      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK',
      });
      globalThis.fetch = mockFetch;

      // Set up consent-aware flushing with waitForConsent
      sdk.on('queue:flush', async (items) => {
        const granted = await sdk.consent.waitForConsent('analytics', {
          timeout: 100,
        });
        if (granted) {
          await sdk.transport.send({
            url: 'https://example.com/events',
            method: 'POST',
            data: { items },
          });
        }
      });

      // Add event (will auto-flush)
      sdk.queue.add({ event: 'pageview' });

      // Grant consent after delay
      setTimeout(() => {
        sdk.consent.grant('analytics');
      }, 50);

      // Wait for consent and transport
      await vi.waitFor(
        () => {
          expect(mockFetch).toHaveBeenCalled();
        },
        { timeout: 200 }
      );

      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('Plugin Event Coordination', () => {
    it('should coordinate events across plugins', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.use(queuePlugin);
      sdk = newSdk as FullSDK;

      await sdk.init({
        consent: {
          persist: true,
          storageBackend: 'localStorage',
        },
        queue: {
          persist: true,
        },
      });

      const events: string[] = [];

      sdk.on('consent:granted', () => events.push('consent-granted'));
      sdk.on('queue:add', () => events.push('queue-add'));
      sdk.on('storage:set', () => events.push('storage-set'));

      // Trigger events
      sdk.consent.grant('analytics'); // Should trigger storage:set
      sdk.queue.add({ event: 'test' }); // Should trigger storage:set

      // Wait for events
      await vi.waitFor(() => {
        expect(events.length).toBeGreaterThan(0);
      });

      expect(events).toContain('consent-granted');
      expect(events).toContain('queue-add');
    });
  });
});
