/**
 * XMLHttpRequest Transport - Fallback for browsers without fetch
 *
 * Features:
 * - Full HTTP methods
 * - Request/response headers
 * - JSON request/response
 * - Timeout support
 * - Broader browser support than fetch
 *
 * Use cases:
 * - Fallback when fetch unavailable
 * - Older browser support (not IE11, but older modern browsers)
 */

import type { Transport, TransportRequest, TransportResponse } from '../types';

export class XHRTransport implements Transport {
  name: 'xhr' = 'xhr';

  async send(request: TransportRequest): Promise<TransportResponse> {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      const timeout = setTimeout(() => {
        xhr.abort();
        resolve({
          ok: false,
          status: 0,
          error: new Error('Request timeout'),
        });
      }, request.timeout || 5000);

      xhr.onload = () => {
        clearTimeout(timeout);

        // Try to parse JSON response
        let data: unknown = null;
        try {
          if (xhr.responseText) {
            data = JSON.parse(xhr.responseText);
          }
        } catch {
          // Not JSON, that's ok
        }

        resolve({
          ok: xhr.status >= 200 && xhr.status < 300,
          status: xhr.status,
          data,
        });
      };

      xhr.onerror = () => {
        clearTimeout(timeout);
        resolve({
          ok: false,
          status: 0,
          error: new Error('Network error'),
        });
      };

      xhr.onabort = () => {
        clearTimeout(timeout);
        resolve({
          ok: false,
          status: 0,
          error: new Error('Request aborted'),
        });
      };

      try {
        xhr.open(request.method || 'POST', request.url);
        xhr.setRequestHeader('Content-Type', 'application/json');

        // Set custom headers
        for (const [key, value] of Object.entries(request.headers || {})) {
          xhr.setRequestHeader(key, value);
        }

        xhr.send(request.data ? JSON.stringify(request.data) : null);
      } catch (error) {
        clearTimeout(timeout);
        resolve({
          ok: false,
          status: 0,
          error: error as Error,
        });
      }
    });
  }

  supports(): boolean {
    return typeof XMLHttpRequest !== 'undefined';
  }
}
