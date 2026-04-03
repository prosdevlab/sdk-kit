/**
 * Fetch Transport - Modern, full-featured HTTP client
 *
 * Features:
 * - Full HTTP methods (GET, POST, PUT, DELETE)
 * - Request/response headers
 * - JSON request/response
 * - Timeout support (AbortController)
 * - Promise-based
 * - CORS support
 */

import type { Transport, TransportRequest, TransportResponse } from '../types';

export class FetchTransport implements Transport {
  name: 'fetch' = 'fetch';

  async send(request: TransportRequest): Promise<TransportResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), request.timeout || 5000);

    try {
      // Determine content type and body serialization
      const contentType = request.contentType || 'application/json';
      const body = request.data
        ? contentType === 'text/plain'
          ? String(request.data)
          : JSON.stringify(request.data)
        : undefined;

      const response = await fetch(request.url, {
        method: request.method || 'POST',
        headers: {
          'Content-Type': contentType,
          ...request.headers,
        },
        body,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      // Try to parse JSON response, fallback to null
      let data: unknown = null;
      try {
        const text = await response.text();
        if (text) {
          data = JSON.parse(text);
        }
      } catch {
        // Not JSON or empty, that's ok
      }

      return {
        ok: response.ok,
        status: response.status,
        data,
      };
    } catch (error) {
      clearTimeout(timeout);

      // AbortController throws AbortError
      if ((error as Error).name === 'AbortError') {
        return {
          ok: false,
          status: 0,
          error: new Error('Request timeout'),
        };
      }

      return {
        ok: false,
        status: 0,
        error: error as Error,
      };
    }
  }

  supports(): boolean {
    return typeof fetch !== 'undefined' && typeof AbortController !== 'undefined';
  }
}
