/**
 * Beacon Transport - Reliable for page unload events
 *
 * Features:
 * - Guaranteed to send (queued by browser)
 * - Works during page unload
 * - Non-blocking
 * - POST with JSON (via Blob)
 *
 * Limitations:
 * - No response data
 * - No retry (fire and forget)
 * - 64KB payload limit
 *
 * Use cases:
 * - Page unload events
 * - Session end tracking
 * - Final analytics flush
 */

import type { Transport, TransportRequest, TransportResponse } from '../types';

export class BeaconTransport implements Transport {
  name: 'beacon' = 'beacon';

  async send(request: TransportRequest): Promise<TransportResponse> {
    try {
      // Convert data to Blob with JSON content type
      const blob = new Blob([JSON.stringify(request.data || {})], {
        type: 'application/json',
      });

      // sendBeacon returns true if successfully queued
      const sent = navigator.sendBeacon(request.url, blob);

      return {
        ok: sent,
        status: sent ? 200 : 0,
        error: sent ? undefined : new Error('Beacon failed to queue'),
      };
    } catch (error) {
      return {
        ok: false,
        status: 0,
        error: error as Error,
      };
    }
  }

  supports(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function';
  }
}
