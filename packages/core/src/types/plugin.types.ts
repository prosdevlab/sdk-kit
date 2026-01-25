/**
 * Plugin system types.
 *
 * These types define the plugin architecture and function signatures.
 *
 * @module plugin.types
 */

import type { Config } from '../capabilities/config';
import type { SDK } from '../sdk';
import type {
  Defaulter,
  Emitter,
  Exposer,
  Extensible,
  Namespaced,
  Requirer,
} from './capability.types';

/**
 * Plugin interface combining all capabilities.
 *
 * Plugins receive this object as their first parameter, providing access to
 * all plugin capabilities through capability injection.
 *
 * This follows the JSTag3 pattern of intersection types for capabilities.
 *
 * @since 1.0.0 - Base capabilities (Namespaced, Emitter, Defaulter, Exposer, Requirer)
 * @since 2.0.0 - Added Extensible for plugin-to-plugin capabilities
 */
export interface Plugin extends Namespaced, Emitter, Defaulter, Exposer, Requirer, Extensible {}

/**
 * Plugin function signature.
 *
 * Plugins are pure functions that receive capabilities and configure themselves.
 * This follows the functional plugin pattern from JSTag3.
 *
 * @param plugin - Plugin capabilities (namespace, emit, defaults, expose, etc.)
 * @param instance - SDK instance for subscribing to SDK events
 * @param config - Configuration object for reading plugin config
 *
 * @example
 * ```typescript
 * function analyticsPlugin(
 *   plugin: Plugin,
 *   instance: SDK,
 *   config: Config
 * ): void {
 *   // 1. Set namespace
 *   plugin.ns('analytics');
 *
 *   // 2. Set defaults
 *   plugin.defaults({
 *     analytics: {
 *       enabled: true,
 *       endpoint: '/api/track'
 *     }
 *   });
 *
 *   // 3. Expose public API
 *   plugin.expose({
 *     track(event: string, properties?: any) {
 *       const endpoint = config.get('analytics.endpoint');
 *       fetch(endpoint, {
 *         method: 'POST',
 *         body: JSON.stringify({ event, properties })
 *       });
 *     }
 *   });
 *
 *   // 4. Listen to SDK events
 *   instance.on('sdk:ready', () => {
 *     console.log('Analytics plugin initialized');
 *   });
 * }
 *
 * // Usage
 * const sdk = new SDK({ analytics: { endpoint: '/track' } });
 * sdk.use(analyticsPlugin);
 * await sdk.init();
 * sdk.track('Page Viewed');
 * ```
 */
export type PluginFunction = (plugin: Plugin, instance: SDK, config: Config) => void;
