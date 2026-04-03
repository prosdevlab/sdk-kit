import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { storagePlugin } from '../storage';
import { contextPlugin } from './context';

describe('Context Plugin', () => {
  let sdk: SDK;

  beforeEach(() => {
    sdk = new SDK();
    sdk.use(contextPlugin);

    // Mock window/document/navigator
    vi.stubGlobal('window', {
      location: {
        href: 'https://example.com/products?utm_source=google&utm_campaign=summer&id=123',
        pathname: '/products',
        hash: '#reviews',
        host: 'example.com',
      },
      screen: {
        width: 1920,
        height: 1080,
      },
    });

    vi.stubGlobal('document', {
      referrer: 'https://google.com/search',
      title: 'Products - Example Store',
    });

    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      language: 'en-US',
      cookieEnabled: true,
      doNotTrack: '0',
    });

    // Mock localStorage/sessionStorage
    const storage = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) || null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storage.get(key) || null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
  });

  afterEach(() => {
    sdk.destroy();
    vi.unstubAllGlobals();
  });

  describe('Basic Functionality', () => {
    it('should expose context methods', async () => {
      await sdk.init();

      expect(sdk.context).toBeDefined();
      expect(sdk.context.get).toBeInstanceOf(Function);
      expect(sdk.context.getPage).toBeInstanceOf(Function);
      expect(sdk.context.getDevice).toBeInstanceOf(Function);
      expect(sdk.context.getScreen).toBeInstanceOf(Function);
      expect(sdk.context.getEnvironment).toBeInstanceOf(Function);
      expect(sdk.context.refresh).toBeInstanceOf(Function);
    });

    it('should collect full context', async () => {
      await sdk.init();

      const context = sdk.context.get();

      expect(context).toHaveProperty('page');
      expect(context).toHaveProperty('device');
      expect(context).toHaveProperty('screen');
      expect(context).toHaveProperty('environment');
      expect(context).toHaveProperty('timestamp');
    });

    it('should cache context', async () => {
      await sdk.init();

      const context1 = sdk.context.get();
      const context2 = sdk.context.get();

      expect(context1).toBe(context2); // Same object reference
    });

    it('should refresh context', async () => {
      await sdk.init();

      const context1 = sdk.context.get();

      // Change location
      (window.location as any).pathname = '/new-page';

      sdk.context.refresh();
      const context2 = sdk.context.get();

      expect(context1).not.toBe(context2); // Different object
      expect(context2.page.path).toBe('/new-page');
    });
  });

  describe('Page Context', () => {
    it('should collect URL and path', async () => {
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.url).toBe(
        'https://example.com/products?utm_source=google&utm_campaign=summer&id=123'
      );
      expect(page.path).toBe('/products');
    });

    it('should collect hash and title', async () => {
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.hash).toBe('#reviews');
      expect(page.title).toBe('Products - Example Store');
    });

    it('should collect UTM params by default', async () => {
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.utmParams).toEqual({
        utm_source: 'google',
        utm_campaign: 'summer',
      });
      expect(page.query).toEqual({
        utm_source: 'google',
        utm_campaign: 'summer',
      });
      expect(page.query).not.toHaveProperty('id'); // Not captured by default
    });

    it('should capture allow-listed query params', async () => {
      sdk = new SDK({
        context: {
          queryParamsAllowList: ['id'],
        },
      });
      sdk.use(contextPlugin);
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.query).toEqual({
        utm_source: 'google',
        utm_campaign: 'summer',
        id: '123', // Allow-listed
      });
    });

    it('should capture all query params when opted in', async () => {
      sdk = new SDK({
        context: {
          captureAllQueryParams: true,
        },
      });
      sdk.use(contextPlugin);
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.query).toEqual({
        utm_source: 'google',
        utm_campaign: 'summer',
        id: '123',
      });
    });

    it('should collect external referrer', async () => {
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.referrer).toBe('google.com/search'); // Stripped protocol
    });

    it('should ignore internal referrer', async () => {
      (document as any).referrer = 'https://example.com/home';

      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.referrer).toBe(''); // Internal, ignored
    });

    it('should detect new session', async () => {
      await sdk.init();

      const page = sdk.context.getPage();

      expect(page.isSessionStart).toBe(true);
      expect(page.sessionReferrer).toBe('google.com/search');
    });

    it('should detect returning session with Storage plugin', async () => {
      sdk.use(storagePlugin);
      await sdk.init();

      // First visit
      const page1 = sdk.context.getPage();
      expect(page1.isSessionStart).toBe(true);

      // Refresh (simulate new page in same session)
      sdk.context.refresh();
      const page2 = sdk.context.getPage();

      expect(page2.isSessionStart).toBe(false);
      expect(page2.sessionReferrer).toBeUndefined(); // Not a new session
    });
  });

  describe('Device Context', () => {
    it('should detect desktop', async () => {
      await sdk.init();

      const device = sdk.context.getDevice();

      expect(device.type).toBe('desktop');
      expect(device.userAgent).toContain('Windows');
    });

    it('should detect mobile', async () => {
      (navigator as any).userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)';

      await sdk.init();

      const device = sdk.context.getDevice();

      expect(device.type).toBe('mobile');
      expect(device.userAgent).toContain('iPhone');
    });

    it('should detect tablet as mobile', async () => {
      (navigator as any).userAgent = 'Mozilla/5.0 (iPad; CPU OS 14_0)';

      await sdk.init();

      const device = sdk.context.getDevice();

      expect(device.type).toBe('mobile');
    });

    it('should detect Android mobile', async () => {
      (navigator as any).userAgent = 'Mozilla/5.0 (Linux; Android 10; SM-G973F)';

      await sdk.init();

      const device = sdk.context.getDevice();

      expect(device.type).toBe('mobile');
    });
  });

  describe('Screen Context', () => {
    it('should collect screen dimensions', async () => {
      await sdk.init();

      const screen = sdk.context.getScreen();

      expect(screen.width).toBe(1920);
      expect(screen.height).toBe(1080);
    });

    it('should handle missing screen', async () => {
      (window as any).screen = undefined;

      await sdk.init();

      const screen = sdk.context.getScreen();

      expect(screen.width).toBe(0);
      expect(screen.height).toBe(0);
    });
  });

  describe('Environment Context', () => {
    it('should collect timezone offset', async () => {
      // Mock Date.getTimezoneOffset
      const originalGetTimezoneOffset = Date.prototype.getTimezoneOffset;
      Date.prototype.getTimezoneOffset = vi.fn(() => 480); // PST = UTC-8 = 480 minutes offset

      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.timezoneOffset).toBe(-8); // -480 / 60 = -8

      Date.prototype.getTimezoneOffset = originalGetTimezoneOffset;
    });

    it('should collect language', async () => {
      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.language).toBe('en-US');
    });

    it('should fallback to unknown when language is missing', async () => {
      await sdk.init();

      delete (navigator as any).language;
      sdk.context.refresh(); // Refresh to pick up the change

      const env = sdk.context.getEnvironment();

      expect(env.language).toBe('unknown');
    });

    it('should detect cookie enabled', async () => {
      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.cookieEnabled).toBe(true);
    });

    it('should detect Do Not Track', async () => {
      (navigator as any).doNotTrack = '1';

      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.doNotTrack).toBe(true);
    });

    it('should detect localStorage availability', async () => {
      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.hasLocalStorage).toBe(true);
    });

    it('should detect when localStorage is unavailable', async () => {
      vi.stubGlobal('localStorage', {
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      });

      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.hasLocalStorage).toBe(false);
    });

    it('should detect sessionStorage availability', async () => {
      await sdk.init();

      const env = sdk.context.getEnvironment();

      expect(env.hasSessionStorage).toBe(true);
    });
  });

  describe('Events', () => {
    it('should emit context:collected on first get', async () => {
      const spy = vi.fn();
      sdk.on('context:collected', spy);

      await sdk.init();
      sdk.context.get();

      expect(spy).toHaveBeenCalledOnce();
      expect(spy).toHaveBeenCalledWith(
        expect.objectContaining({
          page: expect.any(Object),
          device: expect.any(Object),
          screen: expect.any(Object),
          environment: expect.any(Object),
          timestamp: expect.any(Number),
        })
      );
    });

    it('should not emit context:collected on cached get', async () => {
      const spy = vi.fn();
      sdk.on('context:collected', spy);

      await sdk.init();
      sdk.context.get();
      sdk.context.get();

      expect(spy).toHaveBeenCalledOnce(); // Only once
    });

    it('should emit context:refreshed on refresh', async () => {
      const spy = vi.fn();
      sdk.on('context:refreshed', spy);

      await sdk.init();
      sdk.context.get();
      sdk.context.refresh();

      expect(spy).toHaveBeenCalledOnce();
    });
  });

  describe('Configuration', () => {
    it('should use custom session cookie name', async () => {
      sdk = new SDK({
        context: {
          sessionCookieName: '_custom_session',
        },
      });
      sdk.use(storagePlugin);
      sdk.use(contextPlugin);
      await sdk.init();

      sdk.context.getPage();

      const cookie = sdk.storage.get('_custom_session', { backend: 'cookie' });
      expect(cookie).toBe('1');
    });

    it('should use custom session duration', async () => {
      sdk = new SDK({
        context: {
          sessionDuration: 3600, // 1 hour
        },
      });
      sdk.use(storagePlugin);
      sdk.use(contextPlugin);
      await sdk.init();

      sdk.context.getPage();

      // Session cookie should exist
      const cookie = sdk.storage.get('_sdk_session', { backend: 'cookie' });
      expect(cookie).toBe('1');
    });
  });

  describe('Non-Browser Environment', () => {
    it('should handle missing window', async () => {
      vi.unstubAllGlobals();

      // jsdom provides a default window, so we need to delete it
      const originalWindow = global.window;
      const originalDocument = global.document;
      const originalNavigator = global.navigator;

      delete (global as any).window;
      delete (global as any).document;
      delete (global as any).navigator;

      await sdk.init();

      const context = sdk.context.get();

      expect(context.page.url).toBe('');
      expect(context.page.path).toBe('');
      expect(context.device.type).toBe('unknown');
      expect(context.screen.width).toBe(0);
      expect(context.environment.language).toBe('unknown');

      // Restore
      (global as any).window = originalWindow;
      (global as any).document = originalDocument;
      (global as any).navigator = originalNavigator;
    });
  });
});
