/**
 * Transport Plugin - HTTP transport abstraction
 *
 * Features:
 * - Multiple transports (fetch, beacon, pixel, xhr)
 * - Automatic transport selection
 * - Retry logic with exponential backoff
 * - Request/response hooks
 * - Event emission
 */

import type { Config, PluginFunction, SDK } from '@prosdevlab/sdk-kit';
import { BeaconTransport } from './transports/beacon';
import { FetchTransport } from './transports/fetch';
import { PixelTransport } from './transports/pixel';
import { XHRTransport } from './transports/xhr';
import type {
  Transport,
  TransportConfig,
  TransportMethod,
  TransportPlugin,
  TransportRequest,
  TransportResponse,
} from './types';

/**
 * Transport plugin state
 */
interface TransportState {
  config: {
    defaultTransport: TransportMethod;
    defaultTimeout: number;
    defaultRetries: number;
    beforeSend?: (request: TransportRequest) => TransportRequest | Promise<TransportRequest>;
    afterSend?: (response: TransportResponse) => void | Promise<void>;
  };
  transports: Map<TransportMethod, Transport>;
  isPageUnloading: boolean;
}

/**
 * Select the best transport for the request
 */
function selectTransport(request: TransportRequest, state: TransportState): Transport {
  // 1. User specified transport
  if (request.transport) {
    const transport = state.transports.get(request.transport);
    if (transport?.supports()) {
      return transport;
    }
  }

  // 2. Page unload? Use beacon
  if (state.isPageUnloading) {
    const beacon = state.transports.get('beacon');
    if (beacon?.supports()) {
      return beacon;
    }
  }

  // 3. Normal request? Use fetch
  const fetchTransport = state.transports.get('fetch');
  if (fetchTransport?.supports()) {
    return fetchTransport;
  }

  // 4. Fallback to XHR
  const xhr = state.transports.get('xhr');
  if (xhr?.supports()) {
    return xhr;
  }

  // 5. Ultimate fallback: pixel
  const pixel = state.transports.get('pixel');
  if (pixel?.supports()) {
    return pixel;
  }

  // This should never happen, but just in case
  throw new Error('No supported transport available');
}

/**
 * Send request with retry logic (exponential backoff)
 */
async function sendWithRetry(
  request: TransportRequest,
  transport: Transport,
  state: TransportState,
  logFn?: (level: 'warn' | 'error', message: string, data?: unknown) => void
): Promise<TransportResponse> {
  const maxRetries = request.retries ?? state.config.defaultRetries;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await transport.send(request);

      // Success!
      if (response.ok) {
        return response;
      }

      // Don't retry 4xx errors (client errors - bad request, not found, etc.)
      if (response.status >= 400 && response.status < 500) {
        return response;
      }

      lastError = response.error || new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error as Error;
    }

    // Wait before retry (exponential backoff)
    if (attempt < maxRetries) {
      const delay = Math.min(1000 * 2 ** attempt, 10000); // Max 10s

      logFn?.('warn', 'Retrying request', {
        attempt: attempt + 1,
        maxRetries,
        delay,
        url: request.url,
      });

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // All retries failed
  logFn?.('error', 'Max retries exceeded', {
    attempts: maxRetries + 1,
    url: request.url,
  });

  return {
    ok: false,
    status: 0,
    error: lastError || new Error('Max retries exceeded'),
  };
}

/**
 * Transport plugin implementation
 */
const transportPlugin: PluginFunction = (plugin, instance: SDK, config: Config) => {
  plugin.ns('transport');

  // Initialize state
  const state: TransportState = {
    config: {
      defaultTransport: 'fetch',
      defaultTimeout: 5000,
      defaultRetries: 3,
    },
    transports: new Map<TransportMethod, Transport>([
      ['fetch', new FetchTransport()],
      ['beacon', new BeaconTransport()],
      ['xhr', new XHRTransport()],
      ['pixel', new PixelTransport()],
    ]),
    isPageUnloading: false,
  };

  // Set defaults
  plugin.defaults({
    transport: {
      defaultTransport: 'fetch',
      defaultTimeout: 5000,
      defaultRetries: 3,
    },
  });

  // Apply config from SDK
  const transportConfig = config.get('transport') as Partial<TransportConfig> | undefined;
  if (transportConfig) {
    Object.assign(state.config, transportConfig);
  }

  // Track page unload for beacon transport selection
  if (typeof window !== 'undefined') {
    const handleUnload = () => {
      state.isPageUnloading = true;
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);

    // Cleanup on SDK destroy
    instance.on('sdk:destroy', () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    });
  }

  // Expose API
  plugin.expose({
    transport: {
      /**
       * Send HTTP request
       */
      async send(request: TransportRequest): Promise<TransportResponse> {
        const startTime = Date.now();

        // Apply defaults
        const fullRequest: TransportRequest = {
          timeout: state.config.defaultTimeout,
          retries: state.config.defaultRetries,
          ...request,
        };

        // Log request start (never log body or auth headers for privacy)
        plugin.log?.('debug', 'Sending request', {
          method: fullRequest.method || 'POST',
          url: fullRequest.url,
          transport: fullRequest.transport || state.config.defaultTransport,
        });

        // Emit event
        plugin.emit('transport:send', fullRequest);

        try {
          // beforeSend hook
          let processedRequest = fullRequest;
          if (state.config.beforeSend) {
            processedRequest = await state.config.beforeSend(fullRequest);
          }

          // Select transport
          const transport = selectTransport(processedRequest, state);

          // Send with retry
          const response = await sendWithRetry(processedRequest, transport, state, plugin.log);

          // Calculate duration
          const duration = Date.now() - startTime;

          // afterSend hook
          if (state.config.afterSend) {
            await state.config.afterSend(response);
          }

          // Emit events and log results
          if (response.ok) {
            plugin.log?.('debug', 'Request completed', {
              statusCode: response.status,
              duration,
            });
            plugin.emit('transport:success', response);
          } else {
            plugin.log?.('error', 'Request failed', {
              method: fullRequest.method || 'POST',
              url: fullRequest.url,
              error: response.error ? response.error.message : 'Unknown error',
              duration,
            });
            plugin.emit('transport:error', response.error || new Error('Request failed'));
          }

          return response;
        } catch (error) {
          const duration = Date.now() - startTime;

          plugin.log?.('error', 'Request failed', {
            method: fullRequest.method || 'POST',
            url: fullRequest.url,
            error: error instanceof Error ? error.message : 'Unknown error',
            duration,
          });

          const errorResponse: TransportResponse = {
            ok: false,
            status: 0,
            error: error as Error,
          };

          plugin.emit('transport:error', error);

          return errorResponse;
        }
      },

      /**
       * Configure transport plugin
       */
      configure(options: TransportConfig): void {
        Object.assign(state.config, options);
      },
    } as TransportPlugin,
  });
};

export default transportPlugin;
