/**
 * Monitor Plugin
 *
 * Demonstrates:
 * - Plugin-to-plugin communication via events
 * - Wildcard event patterns
 * - Reading from config
 */

import type { PluginFunction } from '@prosdevlab/sdk-kit';

export const monitorPlugin: PluginFunction = (plugin, instance, config) => {
  // 1. Set namespace
  plugin.ns('monitor');

  // 2. Provide defaults
  plugin.defaults({
    monitor: {
      enabled: true,
      verbose: false,
    },
  });

  // Internal counters
  const stats = {
    trackedEvents: 0,
    identifyCalls: 0,
    pageViews: 0,
    logMessages: 0,
    errors: 0,
  };

  // 3. Expose public API
  plugin.expose({
    /**
     * Get monitoring statistics
     */
    getStats() {
      return { ...stats };
    },

    /**
     * Reset statistics
     */
    resetStats() {
      stats.trackedEvents = 0;
      stats.identifyCalls = 0;
      stats.pageViews = 0;
      stats.logMessages = 0;
      stats.errors = 0;
    },
  });

  // 4. Listen to events from other plugins
  const enabled = config.get<boolean>('monitor.enabled');
  const verbose = config.get<boolean>('monitor.verbose');

  if (enabled) {
    // Listen to all analytics events using wildcard
    instance.on('analytics:*', (data: any) => {
      if (verbose) {
        console.log('[Monitor] Analytics event:', data);
      }
    });

    // Listen to specific analytics events
    instance.on('analytics:tracked', () => {
      stats.trackedEvents++;
    });

    instance.on('analytics:identified', () => {
      stats.identifyCalls++;
    });

    instance.on('analytics:page', () => {
      stats.pageViews++;
    });

    // Listen to logger events
    instance.on('logger:logged', (data: any) => {
      stats.logMessages++;
      if (data.level === 'error') {
        stats.errors++;
      }
    });

    // Log stats periodically
    instance.on('sdk:ready', () => {
      setInterval(() => {
        if (verbose) {
          console.log('[Monitor] Current stats:', stats);
        }
      }, 10000); // Every 10 seconds
    });
  }
};
