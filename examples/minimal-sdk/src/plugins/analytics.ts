/**
 * Analytics Plugin
 *
 * Demonstrates:
 * - Event emission
 * - Config usage
 * - Plugin communication via events
 * - Public API exposure
 */

import type { PluginFunction } from '@prosdevlab/sdk-kit';

export const analyticsPlugin: PluginFunction = (plugin, instance, config) => {
  // 1. Set namespace
  plugin.ns('analytics');

  // 2. Provide defaults
  plugin.defaults({
    analytics: {
      enabled: true,
      endpoint: 'https://api.example.com/events',
      batchSize: 10,
      flushInterval: 5000,
    },
  });

  // Internal state
  const eventQueue: any[] = [];
  let flushTimer: ReturnType<typeof setInterval> | null = null;

  /**
   * Flush events to endpoint
   */
  async function flush() {
    if (eventQueue.length === 0) return;

    const enabled = config.get<boolean>('analytics.enabled');
    if (!enabled) return;

    const endpoint = config.get<string>('analytics.endpoint');
    const events = [...eventQueue];
    eventQueue.length = 0;

    // Emit event for other plugins
    plugin.emit('analytics:flushing', { count: events.length });

    // In a real SDK, this would make an HTTP request
    console.log(`[Analytics] Flushing ${events.length} events to ${endpoint}`);
    console.log('[Analytics] Events:', events);

    plugin.emit('analytics:flushed', { count: events.length, success: true });
  }

  /**
   * Start auto-flush timer
   */
  function startFlushTimer() {
    if (flushTimer) return;

    const interval = config.get<number>('analytics.flushInterval');
    flushTimer = setInterval(() => {
      flush();
    }, interval);
  }

  /**
   * Stop auto-flush timer
   */
  function stopFlushTimer() {
    if (flushTimer) {
      clearInterval(flushTimer);
      flushTimer = null;
    }
  }

  // 3. Expose public API
  plugin.expose({
    /**
     * Track an event
     */
    track(eventName: string, properties?: Record<string, any>) {
      const event = {
        type: 'track',
        name: eventName,
        properties: properties || {},
        timestamp: Date.now(),
      };

      eventQueue.push(event);
      plugin.emit('analytics:tracked', event);

      // Auto-flush if batch size reached
      const batchSize = config.get<number>('analytics.batchSize');
      if (eventQueue.length >= batchSize) {
        flush();
      }
    },

    /**
     * Identify a user
     */
    identify(userId: string, traits?: Record<string, any>) {
      const event = {
        type: 'identify',
        userId,
        traits: traits || {},
        timestamp: Date.now(),
      };

      eventQueue.push(event);
      plugin.emit('analytics:identified', event);
    },

    /**
     * Track a page view
     */
    page(pageName: string, properties?: Record<string, any>) {
      const event = {
        type: 'page',
        name: pageName,
        properties: properties || {},
        timestamp: Date.now(),
      };

      eventQueue.push(event);
      plugin.emit('analytics:page', event);
    },

    /**
     * Manually flush events
     */
    flush,
  });

  // 4. Listen to lifecycle events
  instance.on('sdk:ready', () => {
    startFlushTimer();
    plugin.emit('analytics:ready');
  });

  instance.on('sdk:destroy', () => {
    stopFlushTimer();
    // Flush remaining events before destroy
    flush();
  });
};
