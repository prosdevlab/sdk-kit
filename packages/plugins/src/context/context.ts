import type { PluginFunction, SDK } from '@prosdevlab/sdk-kit';
import type { StoragePlugin } from '../storage/storage';
import { collectDevice, type DeviceContext } from './collectors/device';
import { collectEnvironment, type EnvironmentContext } from './collectors/environment';
import { collectPage, type PageContext } from './collectors/page';
import { collectScreen, type ScreenContext } from './collectors/screen';

export interface Context {
  page: PageContext;
  device: DeviceContext;
  screen: ScreenContext;
  environment: EnvironmentContext;
  capabilities: {
    cookies: boolean;
    localStorage: boolean;
    sessionStorage: boolean;
  };
  timestamp: number;
}

export interface ContextPlugin {
  get(): Context;
  getPage(): PageContext;
  getDevice(): DeviceContext;
  getScreen(): ScreenContext;
  getEnvironment(): EnvironmentContext;
  refresh(): void;
}

export interface ContextPluginConfig {
  context?: {
    disabled?: boolean;
    captureAllQueryParams?: boolean;
    queryParamsAllowList?: string[];
    sessionCookieName?: string;
    sessionDuration?: number;
  };
}

/**
 * Context Plugin - Automatic page and environment context collection
 *
 * Features:
 * - Privacy-first query param filtering (UTM + opt-in)
 * - External referrer tracking with session attribution
 * - Cookie-based session detection
 * - Storage availability detection
 * - Simple mobile/desktop detection
 * - Lazy collection with caching
 *
 * @example
 * ```typescript
 * import { contextPlugin } from '@prosdevlab/sdk-kit-plugins';
 *
 * const sdk = new SDK({
 *   context: {
 *     queryParamsAllowList: ['fbclid', 'gclid']
 *   }
 * });
 *
 * sdk.use(contextPlugin);
 * await sdk.init();
 *
 * const context = sdk.context.get();
 * console.log(context.page.path);
 * console.log(context.device.type);
 * ```
 */
export const contextPlugin: PluginFunction = (plugin, instance, config) => {
  plugin.ns('context');

  // Set defaults (privacy-first)
  plugin.defaults({
    context: {
      disabled: false,
      captureAllQueryParams: false,
      queryParamsAllowList: [], // Empty by default (privacy-first)
      sessionCookieName: '_sdk_session',
      sessionDuration: 1800, // 30 minutes
    },
  });

  // Cached context
  let cachedContext: Context | null = null;

  /**
   * Collect full context (lazy, cached)
   */
  function get(): Context {
    if (cachedContext) {
      return cachedContext;
    }

    const contextConfig = config.get('context') as ContextPluginConfig['context'];
    const storage = (instance as SDK & { storage?: StoragePlugin }).storage;

    const env = collectEnvironment();

    const context: Context = {
      page: collectPage(
        {
          captureAllQueryParams: contextConfig?.captureAllQueryParams,
          queryParamsAllowList: contextConfig?.queryParamsAllowList,
          sessionCookieName: contextConfig?.sessionCookieName,
          sessionDuration: contextConfig?.sessionDuration,
        },
        storage
      ),
      device: collectDevice(),
      screen: collectScreen(),
      environment: env,
      capabilities: {
        cookies: env.cookieEnabled,
        localStorage: env.hasLocalStorage,
        sessionStorage: env.hasSessionStorage,
      },
      timestamp: Date.now(),
    };

    cachedContext = context;

    // Emit event
    plugin.emit('context:collected', context);

    return context;
  }

  /**
   * Get page context only
   */
  function getPage(): PageContext {
    return get().page;
  }

  /**
   * Get device context only
   */
  function getDevice(): DeviceContext {
    return get().device;
  }

  /**
   * Get screen context only
   */
  function getScreen(): ScreenContext {
    return get().screen;
  }

  /**
   * Get environment context only
   */
  function getEnvironment(): EnvironmentContext {
    return get().environment;
  }

  /**
   * Refresh context (for SPAs)
   */
  function refresh(): void {
    cachedContext = null;
    const context = get();
    plugin.emit('context:refreshed', context);
  }

  // Expose public API
  plugin.expose({
    context: {
      get,
      getPage,
      getDevice,
      getScreen,
      getEnvironment,
      refresh,
    },
  });
};
