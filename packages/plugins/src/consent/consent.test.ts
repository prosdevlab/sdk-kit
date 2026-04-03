/**
 * Consent Plugin Tests
 */

import { SDK } from '@prosdevlab/sdk-kit';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type StoragePlugin, storagePlugin } from '../storage/index.js';
import consentPlugin, { type ConsentPlugin } from './consent.js';

interface SDKWithConsent extends SDK {
  consent: ConsentPlugin;
  storage: StoragePlugin;
}

describe('Consent Plugin', () => {
  let sdk: SDKWithConsent;

  beforeEach(async () => {
    // Clear localStorage
    if (typeof window !== 'undefined') {
      window.localStorage.clear();
      document.cookie.split(';').forEach((cookie) => {
        const name = cookie.split('=')[0].trim();
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
      });
    }

    // Create SDK with Storage + Consent plugins
    // Use localStorage backend for better jsdom compatibility
    const newSdk = new SDK();
    newSdk.use(storagePlugin);
    newSdk.use(consentPlugin);
    await newSdk.init({
      consent: {
        storageBackend: 'localStorage',
      },
    });
    sdk = newSdk as SDKWithConsent;
  });

  afterEach(() => {
    sdk?.destroy?.();
  });

  describe('API Surface', () => {
    it('should expose consent API', () => {
      expect(sdk.consent).toBeDefined();
      expect(sdk.consent.isGranted).toBeInstanceOf(Function);
      expect(sdk.consent.isDenied).toBeInstanceOf(Function);
      expect(sdk.consent.isPending).toBeInstanceOf(Function);
      expect(sdk.consent.grant).toBeInstanceOf(Function);
      expect(sdk.consent.deny).toBeInstanceOf(Function);
      expect(sdk.consent.waitForConsent).toBeInstanceOf(Function);
      expect(sdk.consent.getState).toBeInstanceOf(Function);
      expect(sdk.consent.getMetadata).toBeInstanceOf(Function);
      expect(sdk.consent.isCurrentVersion).toBeInstanceOf(Function);
      expect(sdk.consent.revoke).toBeInstanceOf(Function);
    });
  });

  describe('Default State', () => {
    it('should initialize with default state', () => {
      const state = sdk.consent.getState();

      expect(state.necessary).toBe('granted'); // Always granted
      expect(state.functional).toBe('pending');
      expect(state.analytics).toBe('pending');
      expect(state.marketing).toBe('pending');
      expect(state.social).toBe('pending');
    });

    it('should have necessary consent granted by default', () => {
      expect(sdk.consent.isGranted('necessary')).toBe(true);
      expect(sdk.consent.isPending('necessary')).toBe(false);
      expect(sdk.consent.isDenied('necessary')).toBe(false);
    });

    it('should have other categories pending by default', () => {
      expect(sdk.consent.isPending('analytics')).toBe(true);
      expect(sdk.consent.isPending('marketing')).toBe(true);
      expect(sdk.consent.isGranted('analytics')).toBe(false);
      expect(sdk.consent.isGranted('marketing')).toBe(false);
    });
  });

  describe('Grant Consent', () => {
    it('should grant consent for a single category', () => {
      sdk.consent.grant('analytics');

      expect(sdk.consent.isGranted('analytics')).toBe(true);
      expect(sdk.consent.isPending('analytics')).toBe(false);
      expect(sdk.consent.isDenied('analytics')).toBe(false);
    });

    it('should grant consent for multiple categories', () => {
      sdk.consent.grant(['analytics', 'marketing']);

      expect(sdk.consent.isGranted('analytics')).toBe(true);
      expect(sdk.consent.isGranted('marketing')).toBe(true);
    });

    it('should emit consent:granted event', () => {
      const handler = vi.fn();
      sdk.on('consent:granted', handler);

      sdk.consent.grant('analytics');

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          categories: ['analytics'],
          metadata: expect.objectContaining({
            grantedAt: expect.any(Number),
          }),
        })
      );
    });

    it('should emit consent:updated event', () => {
      const handler = vi.fn();
      sdk.on('consent:updated', handler);

      sdk.consent.grant('analytics');

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          state: expect.objectContaining({
            analytics: 'granted',
          }),
        })
      );
    });

    it('should include metadata', () => {
      sdk.consent.grant('analytics', {
        method: 'banner',
        policyVersion: '2.0',
      });

      const metadata = sdk.consent.getMetadata('analytics');
      expect(metadata).toMatchObject({
        method: 'banner',
        policyVersion: '2.0',
        grantedAt: expect.any(Number),
      });
    });
  });

  describe('Deny Consent', () => {
    it('should deny consent for a single category', () => {
      sdk.consent.deny('analytics');

      expect(sdk.consent.isDenied('analytics')).toBe(true);
      expect(sdk.consent.isPending('analytics')).toBe(false);
      expect(sdk.consent.isGranted('analytics')).toBe(false);
    });

    it('should deny consent for multiple categories', () => {
      sdk.consent.deny(['analytics', 'marketing']);

      expect(sdk.consent.isDenied('analytics')).toBe(true);
      expect(sdk.consent.isDenied('marketing')).toBe(true);
    });

    it('should emit consent:denied event', () => {
      const handler = vi.fn();
      sdk.on('consent:denied', handler);

      sdk.consent.deny('analytics');

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          categories: ['analytics'],
          metadata: expect.objectContaining({
            deniedAt: expect.any(Number),
          }),
        })
      );
    });

    it('should include metadata', () => {
      sdk.consent.deny('analytics', {
        method: 'settings',
      });

      const metadata = sdk.consent.getMetadata('analytics');
      expect(metadata).toMatchObject({
        method: 'settings',
        deniedAt: expect.any(Number),
      });
    });
  });

  describe('Wait for Consent', () => {
    it('should resolve immediately if already granted', async () => {
      sdk.consent.grant('analytics');

      const result = await sdk.consent.waitForConsent('analytics');
      expect(result).toBe(true);
    });

    it('should resolve immediately if already denied', async () => {
      sdk.consent.deny('analytics');

      const result = await sdk.consent.waitForConsent('analytics');
      expect(result).toBe(false);
    });

    it('should wait for grant', async () => {
      const promise = sdk.consent.waitForConsent('analytics');

      // Grant after delay
      setTimeout(() => sdk.consent.grant('analytics'), 50);

      const result = await promise;
      expect(result).toBe(true);
    });

    it('should wait for deny', async () => {
      const promise = sdk.consent.waitForConsent('analytics');

      // Deny after delay
      setTimeout(() => sdk.consent.deny('analytics'), 50);

      const result = await promise;
      expect(result).toBe(false);
    });

    it('should timeout if no decision made', async () => {
      const result = await sdk.consent.waitForConsent('analytics', { timeout: 100 });
      expect(result).toBe(false);
    }, 200);

    it('should handle multiple waiters', async () => {
      const promise1 = sdk.consent.waitForConsent('analytics');
      const promise2 = sdk.consent.waitForConsent('analytics');
      const promise3 = sdk.consent.waitForConsent('analytics');

      setTimeout(() => sdk.consent.grant('analytics'), 50);

      const [result1, result2, result3] = await Promise.all([promise1, promise2, promise3]);

      expect(result1).toBe(true);
      expect(result2).toBe(true);
      expect(result3).toBe(true);
    });
  });

  describe('State Management', () => {
    it('should return current state', () => {
      sdk.consent.grant('analytics');
      sdk.consent.deny('marketing');

      const state = sdk.consent.getState();

      expect(state.analytics).toBe('granted');
      expect(state.marketing).toBe('denied');
      expect(state.functional).toBe('pending');
    });

    it('should handle custom categories', () => {
      sdk.consent.grant('custom-category');

      expect(sdk.consent.isGranted('custom-category')).toBe(true);
      expect(sdk.consent.getState()['custom-category']).toBe('granted');
    });
  });

  describe('Persistence', () => {
    it('should persist consent to storage', () => {
      sdk.consent.grant('analytics');

      // Check storage exists via storage plugin
      const stored = sdk.storage.get('_sdk_consent', { backend: 'localStorage' });
      expect(stored).toBeDefined();
      expect(stored).toHaveProperty('state');
    });

    it('should verify storage roundtrip', () => {
      // Test that storage can write and read back
      sdk.storage.set('test_key', { foo: 'bar' }, { backend: 'localStorage' });
      const result = sdk.storage.get('test_key', { backend: 'localStorage' });
      expect(result).toEqual({ foo: 'bar' });
    });

    it('should restore consent from storage on init', async () => {
      // Set consent
      sdk.consent.grant('analytics');
      sdk.consent.deny('marketing');
      sdk.destroy();

      // Create new SDK instance
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should restore state
      expect(sdk2.consent.isGranted('analytics')).toBe(true);
      expect(sdk2.consent.isDenied('marketing')).toBe(true);

      sdk2.destroy();
    });
  });

  describe('Inferred Consent', () => {
    it('should infer consent from existing storage', async () => {
      // Set initial consent
      sdk.consent.grant('analytics');
      const handler = vi.fn();
      sdk.destroy();

      // Create new SDK instance with event listener
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.on('consent:inferred', handler);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should infer consent and emit event
      expect(sdk2.consent.isGranted('analytics')).toBe(true);
      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          categories: expect.arrayContaining(['analytics']),
        })
      );

      sdk2.destroy();
    });

    it('should not infer if inferConsent disabled', async () => {
      // Set initial consent
      sdk.consent.grant('analytics');
      sdk.destroy();

      // Create new SDK with inferConsent disabled
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
          inferConsent: false,
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should still load from storage but not emit inferred event
      expect(sdk2.consent.isGranted('analytics')).toBe(true);

      sdk2.destroy();
    });
  });

  describe('Nuclear Opt-Out', () => {
    it('should revoke all non-necessary consent', () => {
      sdk.consent.grant(['analytics', 'marketing', 'functional']);

      sdk.consent.revoke();

      expect(sdk.consent.isGranted('necessary')).toBe(true); // Still granted
      expect(sdk.consent.isDenied('analytics')).toBe(true);
      expect(sdk.consent.isDenied('marketing')).toBe(true);
      expect(sdk.consent.isDenied('functional')).toBe(true);
    });

    it('should clear consent storage', () => {
      sdk.consent.grant('analytics');
      sdk.consent.revoke();

      // Storage should be removed
      const stored = sdk.storage.get('_sdk_consent', { backend: 'localStorage' });
      expect(stored).toBeNull();
    });

    it('should emit consent:revoked event', () => {
      const handler = vi.fn();
      sdk.on('consent:revoked', handler);

      sdk.consent.grant('analytics');
      sdk.consent.revoke();

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith(
        expect.objectContaining({
          categories: expect.any(Array),
        })
      );
    });

    it('should resolve waiters on revoke', async () => {
      const promise = sdk.consent.waitForConsent('analytics', { timeout: 1000 });

      setTimeout(() => sdk.consent.revoke(), 50);

      const result = await promise;
      expect(result).toBe(false); // Denied
    });
  });

  describe('Metadata', () => {
    it('should return metadata for a category', () => {
      sdk.consent.grant('analytics', {
        method: 'banner',
        policyVersion: '2.0',
      });

      const metadata = sdk.consent.getMetadata('analytics');
      expect(metadata).toMatchObject({
        method: 'banner',
        policyVersion: '2.0',
        grantedAt: expect.any(Number),
      });
    });

    it('should return null for unknown category', () => {
      const metadata = sdk.consent.getMetadata('unknown');
      expect(metadata).toBe(null);
    });

    it('should check policy version', () => {
      sdk.consent.grant('analytics', { policyVersion: '2.0' });

      expect(sdk.consent.isCurrentVersion('analytics', '2.0')).toBe(true);
      expect(sdk.consent.isCurrentVersion('analytics', '1.0')).toBe(false);
    });
  });

  describe('Platform Detection', () => {
    it('should detect OneTrust', async () => {
      // Mock OneTrust
      (globalThis as any).OneTrust = {
        GetDomainData: vi.fn(() => ({
          Groups: [
            { CustomGroupId: 'C0001', Status: 'active' },
            { CustomGroupId: 'C0003', Status: 'active' },
          ],
        })),
        OnConsentChanged: vi.fn(),
      };

      const handler = vi.fn();
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.on('consent:platform-detected', handler);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      expect(handler).toHaveBeenCalledWith({ platform: 'onetrust' });

      sdk2.destroy();
      delete (globalThis as any).OneTrust;
    });

    it('should detect Cookiebot', async () => {
      // Mock Cookiebot
      (globalThis as any).Cookiebot = {
        consent: {
          necessary: true,
          preferences: false,
          statistics: true,
          marketing: false,
        },
      };

      const handler = vi.fn();
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.on('consent:platform-detected', handler);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      expect(handler).toHaveBeenCalledWith({ platform: 'cookiebot' });

      sdk2.destroy();
      delete (globalThis as any).Cookiebot;
    });

    it('should sync OneTrust state on init', async () => {
      // Mock OneTrust
      (globalThis as any).OneTrust = {
        GetDomainData: vi.fn(() => ({
          Groups: [
            { CustomGroupId: 'C0003', Status: 'active' }, // Analytics
            { CustomGroupId: 'C0004', Status: 'inactive' }, // Marketing
          ],
        })),
        OnConsentChanged: vi.fn(),
      };

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should sync state
      expect(sdk2.consent.isGranted('analytics')).toBe(true);
      expect(sdk2.consent.isDenied('marketing')).toBe(true);

      sdk2.destroy();
      delete (globalThis as any).OneTrust;
    });

    it('should handle Cookiebot event listener', async () => {
      // Mock Cookiebot
      (globalThis as any).Cookiebot = {
        consent: {
          necessary: true,
          preferences: false,
          statistics: true,
          marketing: false,
        },
      };

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Trigger Cookiebot event
      const event = new Event('CookiebotOnConsentReady');
      window.dispatchEvent(event);

      // Should sync consent
      expect(sdk2.consent.isGranted('analytics')).toBe(true);
      expect(sdk2.consent.isDenied('functional')).toBe(true);

      sdk2.destroy();
      delete (globalThis as any).Cookiebot;
    });

    it('should handle Cookiebot sync errors gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Mock Cookiebot that throws on access
      (globalThis as any).Cookiebot = {
        get consent() {
          throw new Error('Cookiebot error');
        },
      };

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should log error
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to sync Cookiebot state'),
        expect.any(Error)
      );

      sdk2.destroy();
      delete (globalThis as any).Cookiebot;
      consoleSpy.mockRestore();
    });

    it('should detect Usercentrics', async () => {
      // Mock Usercentrics
      (globalThis as any).UC_UI = {
        isInitialized: true,
      };

      const handler = vi.fn();
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.on('consent:platform-detected', handler);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      expect(handler).toHaveBeenCalledWith({ platform: 'usercentrics' });

      sdk2.destroy();
      delete (globalThis as any).UC_UI;
    });

    it('should handle Usercentrics events', async () => {
      const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

      // Mock Usercentrics
      (globalThis as any).UC_UI = {
        isInitialized: true,
      };

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Trigger Usercentrics events
      window.dispatchEvent(new Event('UC_UI_INITIALIZED'));
      window.dispatchEvent(new Event('UC_UI_CMP_EVENT'));

      // Should log events
      expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('Usercentrics initialized'));
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Usercentrics consent changed'),
        expect.any(Event)
      );

      sdk2.destroy();
      delete (globalThis as any).UC_UI;
      consoleSpy.mockRestore();
    });

    it('should use manual platform configuration', async () => {
      // Mock OneTrust
      (globalThis as any).OneTrust = {
        GetDomainData: vi.fn(() => ({
          Groups: [{ CustomGroupId: 'C0003', Status: 'active' }],
        })),
        OnConsentChanged: vi.fn(),
      };

      // Mock Cookiebot (to test that manual config takes precedence)
      (globalThis as any).Cookiebot = {
        consent: { necessary: true },
      };

      const handler = vi.fn();
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      newSdk.on('consent:platform-detected', handler);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
          platform: 'onetrust', // Manual override
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should use OneTrust (not Cookiebot)
      expect(handler).not.toHaveBeenCalled(); // No auto-detection
      expect(sdk2.consent.isGranted('analytics')).toBe(true);

      sdk2.destroy();
      delete (globalThis as any).OneTrust;
      delete (globalThis as any).Cookiebot;
    });

    it('should handle platform detection errors gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Mock OneTrust that throws
      (globalThis as any).OneTrust = {
        GetDomainData: vi.fn(() => {
          throw new Error('OneTrust error');
        }),
        OnConsentChanged: vi.fn(),
      };

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should log error
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to sync OneTrust state'),
        expect.any(Error)
      );

      sdk2.destroy();
      delete (globalThis as any).OneTrust;
      consoleSpy.mockRestore();
    });

    it('should warn when Usercentrics is unavailable', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Mock Usercentrics as undefined (detected but unavailable)
      (globalThis as any).UC_UI = undefined;

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
          platform: 'usercentrics', // Force Usercentrics init
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should warn
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Usercentrics detected but not available')
      );

      sdk2.destroy();
      consoleSpy.mockRestore();
    });

    it('should handle Usercentrics event listener errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Mock Usercentrics
      (globalThis as any).UC_UI = {
        isInitialized: true,
      };

      // Mock window.addEventListener to throw
      const originalAddEventListener = window.addEventListener;
      window.addEventListener = vi.fn(() => {
        throw new Error('Event listener error');
      });

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should log error
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to integrate with Usercentrics'),
        expect.any(Error)
      );

      sdk2.destroy();
      delete (globalThis as any).UC_UI;
      window.addEventListener = originalAddEventListener;
      consoleSpy.mockRestore();
    });

    it('should handle OneTrust event listener errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Mock OneTrust
      (globalThis as any).OneTrust = {
        GetDomainData: vi.fn(() => ({ Groups: [] })),
        OnConsentChanged: vi.fn(() => {
          throw new Error('Event listener error');
        }),
      };

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should log error
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to listen to OneTrust changes'),
        expect.any(Error)
      );

      sdk2.destroy();
      delete (globalThis as any).OneTrust;
      consoleSpy.mockRestore();
    });

    it('should warn when Cookiebot is unavailable', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Mock Cookiebot as undefined (detected but unavailable)
      (globalThis as any).Cookiebot = undefined;

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
          platform: 'cookiebot', // Force Cookiebot init
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should warn
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Cookiebot detected but not available')
      );

      sdk2.destroy();
      consoleSpy.mockRestore();
    });

    it('should handle Cookiebot event listener errors', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      // Mock Cookiebot
      (globalThis as any).Cookiebot = {
        consent: { necessary: true },
      };

      // Mock window.addEventListener to throw for Cookiebot event
      const originalAddEventListener = window.addEventListener;
      window.addEventListener = vi.fn((event: string) => {
        if (event === 'CookiebotOnConsentReady') {
          throw new Error('Event listener error');
        }
      });

      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      // Should log error
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to listen to Cookiebot changes'),
        expect.any(Error)
      );

      sdk2.destroy();
      delete (globalThis as any).Cookiebot;
      window.addEventListener = originalAddEventListener;
      consoleSpy.mockRestore();
    });
  });

  describe('Custom Configuration', () => {
    it('should use custom storage key', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageKey: '_custom_consent',
          storageBackend: 'localStorage',
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      sdk2.consent.grant('analytics');

      // Check custom storage key via storage plugin
      const stored = sdk2.storage.get('_custom_consent', { backend: 'localStorage' });
      expect(stored).toBeDefined();
      expect(stored).toHaveProperty('state');

      sdk2.destroy();
    });

    it('should use custom defaults', async () => {
      const newSdk = new SDK();
      newSdk.use(storagePlugin);
      newSdk.use(consentPlugin);
      await newSdk.init({
        consent: {
          storageBackend: 'localStorage',
          defaults: {
            analytics: 'granted', // Default to granted
            marketing: 'denied', // Default to denied
          },
        },
      });
      const sdk2 = newSdk as SDKWithConsent;

      expect(sdk2.consent.isGranted('analytics')).toBe(true);
      expect(sdk2.consent.isDenied('marketing')).toBe(true);

      sdk2.destroy();
    });
  });

  describe('Error Handling', () => {
    it('should handle missing storage plugin gracefully', async () => {
      const consoleSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      // Create SDK without storage plugin
      const newSdk = new SDK();
      newSdk.use(consentPlugin);
      await newSdk.init();
      const sdk2 = newSdk as SDKWithConsent;

      // Should still work, just warn
      sdk2.consent.grant('analytics');
      expect(sdk2.consent.isGranted('analytics')).toBe(true);

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Storage plugin not available')
      );

      sdk2.destroy();
      consoleSpy.mockRestore();
    });
  });
});
