/**
 * Pixel Transport - Ultimate fallback, works everywhere
 *
 * Features:
 * - Works everywhere (even ancient browsers)
 * - No CORS issues
 * - Simple and reliable
 * - Timeout support
 *
 * Limitations:
 * - GET only (data in URL)
 * - ~2KB URL length limit
 * - No response data
 * - No error details
 *
 * Use cases:
 * - Fallback when fetch/beacon/xhr unavailable
 * - Simple tracking pixels
 * - Maximum compatibility
 */

import type { Transport, TransportRequest, TransportResponse } from '../types';

/**
 * Flatten nested objects into dot-notation for query params
 * { user: { id: 123 } } => { 'user.id': '123' }
 */
function flattenObject(obj: unknown, prefix = ''): Record<string, string> {
  const result: Record<string, string> = {};

  if (!obj || typeof obj !== 'object') {
    return result;
  }

  for (const [key, value] of Object.entries(obj)) {
    const newKey = prefix ? `${prefix}.${key}` : key;

    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(result, flattenObject(value, newKey));
    } else {
      result[newKey] = String(value);
    }
  }

  return result;
}

export class PixelTransport implements Transport {
  name: 'pixel' = 'pixel';

  async send(request: TransportRequest): Promise<TransportResponse> {
    return new Promise((resolve) => {
      const img = new Image();
      const timeout = setTimeout(() => {
        resolve({
          ok: false,
          status: 0,
          error: new Error('Request timeout'),
        });
      }, request.timeout || 5000);

      img.onload = () => {
        clearTimeout(timeout);
        resolve({
          ok: true,
          status: 200,
        });
      };

      img.onerror = () => {
        clearTimeout(timeout);
        resolve({
          ok: false,
          status: 0,
          error: new Error('Pixel load failed'),
        });
      };

      try {
        // Encode data as query params
        const flattened = flattenObject(request.data);
        const params = new URLSearchParams(flattened);
        const separator = request.url.includes('?') ? '&' : '?';
        img.src = `${request.url}${separator}${params}`;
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
    return typeof Image !== 'undefined';
  }
}
