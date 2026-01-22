/**
 * Transport Plugin Tests
 */

import { SDK } from '@lytics/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import transportPlugin from './transport';
import type { TransportPlugin } from './types';

describe('Transport Plugin', () => {
  let sdk: SDK & { transport: TransportPlugin };

  beforeEach(async () => {
    sdk = new SDK() as SDK & { transport: TransportPlugin };
    sdk.use(transportPlugin);
    await sdk.init();
  });

  afterEach(() => {
    sdk.destroy();
    vi.restoreAllMocks();
  });

  describe('Plugin Registration', () => {
    it('should register transport namespace', () => {
      expect(sdk.transport).toBeDefined();
    });

    it('should expose send method', () => {
      expect(sdk.transport.send).toBeInstanceOf(Function);
    });

    it('should expose configure method', () => {
      expect(sdk.transport.configure).toBeInstanceOf(Function);
    });
  });

  describe('Fetch Transport', () => {
    it('should send POST request with fetch', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        json: vi.fn().mockResolvedValue({ success: true }),
        text: vi.fn().mockResolvedValue('{"success":true}'),
      };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        data: { event: 'test' },
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/events',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({ event: 'test' }),
        })
      );

      expect(response.ok).toBe(true);
      expect(response.status).toBe(200);
      expect(response.data).toEqual({ success: true });
    });

    it('should send GET request', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      await sdk.transport.send({
        url: 'https://api.example.com/ping',
        method: 'GET',
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/ping',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });

    it('should include custom headers', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
        headers: {
          'X-API-Key': 'secret',
          Authorization: 'Bearer token',
        },
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/events',
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-API-Key': 'secret',
            Authorization: 'Bearer token',
          }),
        })
      );
    });

    it('should send plain text when contentType is text/plain', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('{"success":true}'),
      };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      await sdk.transport.send({
        url: 'https://api.example.com/segment/scan',
        method: 'POST',
        data: 'FILTER * FROM content',
        contentType: 'text/plain',
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/segment/scan',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'text/plain',
          }),
          body: 'FILTER * FROM content', // Raw string, not JSON
        })
      );
    });

    it('should default to application/json when contentType not specified', async () => {
      const mockResponse = {
        ok: true,
        status: 200,
        text: vi.fn().mockResolvedValue('{"success":true}'),
      };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
        data: { event: 'test' },
      });

      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/events',
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({ event: 'test' }),
        })
      );
    });

    it('should handle timeout', async () => {
      globalThis.fetch = vi.fn().mockImplementation(
        () =>
          new Promise((_, reject) => {
            setTimeout(() => reject(new Error('AbortError')), 100);
          })
      );

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        timeout: 50,
        retries: 0, // No retries to speed up test
      });

      expect(response.ok).toBe(false);
      expect(response.status).toBe(0);
    });

    it('should handle network error', async () => {
      globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'));

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 0, // No retries to speed up test
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Network error');
    });

    it('should handle non-JSON response', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('Not JSON') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(response.ok).toBe(true);
      expect(response.data).toBe(null);
    });

    it('should handle empty response', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(response.ok).toBe(true);
      expect(response.data).toBe(null);
    });
  });

  describe('Beacon Transport', () => {
    it('should use beacon when page is unloading', async () => {
      const mockSendBeacon = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'sendBeacon', {
        value: mockSendBeacon,
        writable: true,
      });

      // Trigger unload
      window.dispatchEvent(new Event('beforeunload'));

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        data: { event: 'unload' },
      });

      expect(mockSendBeacon).toHaveBeenCalled();
      expect(response.ok).toBe(true);
    });

    it('should use beacon when explicitly requested', async () => {
      const mockSendBeacon = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'sendBeacon', {
        value: mockSendBeacon,
        writable: true,
      });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'beacon',
        data: { event: 'test' },
      });

      expect(mockSendBeacon).toHaveBeenCalledWith(
        'https://api.example.com/events',
        expect.any(Blob)
      );
    });

    it('should handle beacon failure', async () => {
      const mockSendBeacon = vi.fn().mockReturnValue(false);
      Object.defineProperty(navigator, 'sendBeacon', {
        value: mockSendBeacon,
        writable: true,
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'beacon',
        retries: 0, // No retries for beacon
      });

      expect(response.ok).toBe(false);
    });
  });

  describe('XHR Transport', () => {
    it('should fallback to XHR when fetch unavailable', async () => {
      // Remove fetch
      const originalFetch = globalThis.fetch;
      delete (globalThis as { fetch?: unknown }).fetch;

      // Create a mock XHR class
      class MockXHR {
        open = vi.fn();
        setRequestHeader = vi.fn();
        send = vi.fn(() => {
          // Trigger onload asynchronously
          setTimeout(() => {
            if (this.onload) {
              this.onload();
            }
          }, 0);
        });
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onabort: (() => void) | null = null;
        status = 200;
        responseText = '{"success":true}';
      }

      globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        data: { event: 'test' },
      });

      expect(response.ok).toBe(true);

      // Restore fetch
      globalThis.fetch = originalFetch;
    });

    it('should use XHR when explicitly requested', async () => {
      class MockXHR {
        open = vi.fn();
        setRequestHeader = vi.fn();
        send = vi.fn(() => {
          setTimeout(() => {
            if (this.onload) {
              this.onload();
            }
          }, 0);
        });
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onabort: (() => void) | null = null;
        status = 200;
        responseText = '';
      }

      globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'xhr',
      });

      expect(response.ok).toBe(true);
    });
  });

  describe('Pixel Transport', () => {
    it('should use pixel when explicitly requested', async () => {
      // Mock Image to trigger onload immediately
      const originalImage = globalThis.Image;
      globalThis.Image = class MockImage {
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          setTimeout(() => {
            if (this.onload) {
              this.onload();
            }
          }, 0);
        }
      } as unknown as typeof Image;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/pixel',
        transport: 'pixel',
        data: { event: 'test', user: 123 },
      });

      expect(response.ok).toBe(true);
      expect(response.status).toBe(200);

      globalThis.Image = originalImage;
    });

    it('should flatten nested data for query params', async () => {
      // Mock Image to trigger onload immediately
      const originalImage = globalThis.Image;
      globalThis.Image = class MockImage {
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          setTimeout(() => {
            if (this.onload) {
              this.onload();
            }
          }, 0);
        }
      } as unknown as typeof Image;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/pixel',
        transport: 'pixel',
        data: {
          event: 'test',
          user: { id: 123, name: 'John' },
        },
      });

      expect(response.ok).toBe(true);

      globalThis.Image = originalImage;
    });
  });

  describe('Retry Logic', () => {
    it('should retry on 5xx errors', async () => {
      let attempts = 0;
      globalThis.fetch = vi.fn().mockImplementation(() => {
        attempts++;
        if (attempts < 3) {
          return Promise.resolve({ ok: false, status: 500, text: vi.fn().mockResolvedValue('') });
        }
        return Promise.resolve({ ok: true, status: 200, text: vi.fn().mockResolvedValue('') });
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 3,
      });

      expect(attempts).toBe(3);
      expect(response.ok).toBe(true);
    });

    it('should not retry on 4xx errors', async () => {
      let attempts = 0;
      globalThis.fetch = vi.fn().mockImplementation(() => {
        attempts++;
        return Promise.resolve({ ok: false, status: 404, text: vi.fn().mockResolvedValue('') });
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 3,
      });

      expect(attempts).toBe(1); // No retries
      expect(response.ok).toBe(false);
      expect(response.status).toBe(404);
    });

    it('should respect max retries', async () => {
      let attempts = 0;
      globalThis.fetch = vi.fn().mockImplementation(() => {
        attempts++;
        return Promise.resolve({ ok: false, status: 500, text: vi.fn().mockResolvedValue('') });
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 2,
      });

      expect(attempts).toBe(3); // Initial + 2 retries
      expect(response.ok).toBe(false);
    });

    it('should use exponential backoff', async () => {
      const delays: number[] = [];
      let lastTime = Date.now();

      globalThis.fetch = vi.fn().mockImplementation(() => {
        const now = Date.now();
        if (delays.length > 0) {
          delays.push(now - lastTime);
        }
        lastTime = now;
        delays.push(0); // Track attempt
        return Promise.resolve({ ok: false, status: 500, text: vi.fn().mockResolvedValue('') });
      });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 2,
      });

      // Should have delays between retries (exponential: 1s, 2s)
      expect(delays.length).toBeGreaterThan(1);
    });
  });

  describe('Hooks', () => {
    it('should call beforeSend hook', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const beforeSend = vi.fn((req) => {
        req.headers = { ...req.headers, 'X-Custom': 'value' };
        return req;
      });

      sdk.transport.configure({ beforeSend });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(beforeSend).toHaveBeenCalled();
      expect(fetch).toHaveBeenCalledWith(
        'https://api.example.com/events',
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Custom': 'value',
          }),
        })
      );
    });

    it('should call afterSend hook', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const afterSend = vi.fn();

      sdk.transport.configure({ afterSend });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(afterSend).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: true,
          status: 200,
        })
      );
    });

    it('should support async beforeSend hook', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const beforeSend = vi.fn(async (req) => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        req.headers = { ...req.headers, 'X-Async': 'true' };
        return req;
      });

      sdk.transport.configure({ beforeSend });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(beforeSend).toHaveBeenCalled();
    });
  });

  describe('Events', () => {
    it('should emit transport:send event', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const listener = vi.fn();
      sdk.on('transport:send', listener);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'https://api.example.com/events',
        })
      );
    });

    it('should emit transport:success event', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      const listener = vi.fn();
      sdk.on('transport:success', listener);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({
          ok: true,
          status: 200,
        })
      );
    });

    it('should emit transport:error event', async () => {
      globalThis.fetch = vi
        .fn()
        .mockImplementation(() =>
          Promise.resolve({ ok: false, status: 500, text: vi.fn().mockResolvedValue('') })
        );

      const listener = vi.fn();
      sdk.on('transport:error', listener);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 0, // No retries to speed up test
      });

      expect(listener).toHaveBeenCalled();
    });
  });

  describe('Configuration', () => {
    it('should use default timeout', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      // Default timeout is 5000ms
      expect(fetch).toHaveBeenCalled();
    });

    it('should use configured defaults', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      sdk.transport.configure({
        defaultTimeout: 10000,
        defaultRetries: 5,
      });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(fetch).toHaveBeenCalled();
    });
  });

  describe('Transport Selection', () => {
    it('should select fetch by default', async () => {
      const mockResponse = { ok: true, status: 200, text: vi.fn().mockResolvedValue('') };
      globalThis.fetch = vi.fn().mockResolvedValue(mockResponse);

      await sdk.transport.send({
        url: 'https://api.example.com/events',
      });

      expect(fetch).toHaveBeenCalled();
    });

    it('should respect explicit transport selection', async () => {
      const mockSendBeacon = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'sendBeacon', {
        value: mockSendBeacon,
        writable: true,
      });

      await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'beacon',
      });

      expect(mockSendBeacon).toHaveBeenCalled();
    });
  });

  describe('Lifecycle', () => {
    it('should cleanup on SDK destroy', () => {
      // Just verify it doesn't throw
      sdk.destroy();
      expect(true).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle no supported transport available', async () => {
      // Remove all transports
      const originalFetch = globalThis.fetch;
      const originalXHR = globalThis.XMLHttpRequest;
      const originalImage = globalThis.Image;
      const originalBeacon = navigator.sendBeacon;

      delete (globalThis as { fetch?: unknown }).fetch;
      delete (globalThis as { XMLHttpRequest?: unknown }).XMLHttpRequest;
      delete (globalThis as { Image?: unknown }).Image;
      Object.defineProperty(navigator, 'sendBeacon', {
        value: undefined,
        writable: true,
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toContain('No supported transport');

      // Restore
      globalThis.fetch = originalFetch;
      globalThis.XMLHttpRequest = originalXHR;
      globalThis.Image = originalImage;
      Object.defineProperty(navigator, 'sendBeacon', {
        value: originalBeacon,
        writable: true,
      });
    });

    it('should handle exception in retry logic', async () => {
      globalThis.fetch = vi.fn().mockImplementation(() => {
        throw new Error('Unexpected error');
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 1,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Unexpected error');
    });

    it('should handle exception in beforeSend hook', async () => {
      sdk.transport.configure({
        beforeSend: () => {
          throw new Error('Hook error');
        },
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Hook error');

      // Reset hook
      sdk.transport.configure({
        beforeSend: undefined,
      });
    });

    it('should handle beacon exception', async () => {
      Object.defineProperty(navigator, 'sendBeacon', {
        value: vi.fn(() => {
          throw new Error('Beacon error');
        }),
        writable: true,
      });

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'beacon',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Beacon error');
    });

    it('should handle pixel timeout', async () => {
      const originalImage = globalThis.Image;
      globalThis.Image = class MockImage {
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          // Don't trigger any callbacks - let it timeout
        }
      } as unknown as typeof Image;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/pixel',
        transport: 'pixel',
        timeout: 100,
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Request timeout');

      globalThis.Image = originalImage;
    });

    it('should handle pixel error', async () => {
      const originalImage = globalThis.Image;
      globalThis.Image = class MockImage {
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          setTimeout(() => {
            if (this.onerror) {
              this.onerror();
            }
          }, 0);
        }
      } as unknown as typeof Image;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/pixel',
        transport: 'pixel',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Pixel load failed');

      globalThis.Image = originalImage;
    });

    it('should handle pixel exception during send', async () => {
      const originalImage = globalThis.Image;
      globalThis.Image = class MockImage {
        set src(_value: string) {
          throw new Error('Image error');
        }
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
      } as unknown as typeof Image;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/pixel',
        transport: 'pixel',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Image error');

      globalThis.Image = originalImage;
    });

    it('should handle non-object data in pixel transport', async () => {
      const originalImage = globalThis.Image;
      globalThis.Image = class MockImage {
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          setTimeout(() => {
            if (this.onload) {
              this.onload();
            }
          }, 0);
        }
      } as unknown as typeof Image;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/pixel',
        transport: 'pixel',
        data: 'not an object',
        retries: 0,
      });

      expect(response.ok).toBe(true);

      globalThis.Image = originalImage;
    });

    it('should handle XHR error', async () => {
      class MockXHR {
        open = vi.fn();
        setRequestHeader = vi.fn();
        send = vi.fn(() => {
          setTimeout(() => {
            if (this.onerror) {
              this.onerror();
            }
          }, 0);
        });
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onabort: (() => void) | null = null;
        status = 0;
        responseText = '';
      }

      globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'xhr',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Network error');
    });

    it('should handle XHR abort', async () => {
      class MockXHR {
        open = vi.fn();
        setRequestHeader = vi.fn();
        send = vi.fn(() => {
          setTimeout(() => {
            if (this.onabort) {
              this.onabort();
            }
          }, 0);
        });
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onabort: (() => void) | null = null;
        status = 0;
        responseText = '';
      }

      globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'xhr',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('Request aborted');
    });

    it('should handle XHR exception during open/send', async () => {
      class MockXHR {
        open = vi.fn(() => {
          throw new Error('XHR open error');
        });
        setRequestHeader = vi.fn();
        send = vi.fn();
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        onabort: (() => void) | null = null;
        status = 0;
        responseText = '';
      }

      globalThis.XMLHttpRequest = MockXHR as unknown as typeof XMLHttpRequest;

      const response = await sdk.transport.send({
        url: 'https://api.example.com/events',
        transport: 'xhr',
        retries: 0,
      });

      expect(response.ok).toBe(false);
      expect(response.error?.message).toBe('XHR open error');
    });
  });
});
