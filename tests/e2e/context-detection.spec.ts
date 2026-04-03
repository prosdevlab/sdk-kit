import { SDK } from '@prosdevlab/sdk-kit';
import { type ContextPlugin, contextPlugin } from '@prosdevlab/sdk-kit-plugins';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * E2E tests for Context Plugin - Browser Detection
 *
 * Tests accurate browser/device detection across real browsers:
 * - User agent parsing (Chrome, Firefox, Safari)
 * - Device type detection (desktop, mobile, tablet)
 * - Screen dimensions
 * - Browser capabilities
 */

interface SDKWithContext extends SDK {
  context: ContextPlugin;
}

describe('Context Plugin - Browser Detection (E2E)', () => {
  let sdk: SDKWithContext;

  beforeEach(async () => {
    // Create SDK instance
    const newSdk = new SDK();
    newSdk.use(contextPlugin);
    await newSdk.init();
    sdk = newSdk as SDKWithContext;
  });

  afterEach(() => {
    sdk?.destroy();
  });

  it('should detect browser type correctly', () => {
    const context = sdk.context.get();

    // Verify device detection
    expect(context.device).toBeDefined();
    expect(context.device.type).toBe('desktop');

    // Verify environment detection
    expect(context.environment).toBeDefined();
    expect(context.environment.userAgent).toBeTruthy();
    expect(context.environment.language).toBeTruthy();

    // Browser-specific checks
    const ua = context.environment.userAgent.toLowerCase();

    // In Vitest browser mode, we're running in Chromium
    expect(ua).toContain('chrome');
  });

  it('should collect accurate screen dimensions', () => {
    const context = sdk.context.get();

    expect(context.screen).toBeDefined();
    expect(context.screen.width).toBeGreaterThan(0);
    expect(context.screen.height).toBeGreaterThan(0);
    expect(context.screen.availWidth).toBeGreaterThan(0);
    expect(context.screen.availHeight).toBeGreaterThan(0);
    expect(context.screen.colorDepth).toBeGreaterThan(0);
    expect(context.screen.pixelDepth).toBeGreaterThan(0);
  });

  it('should collect page context accurately', () => {
    const context = sdk.context.get();

    expect(context.page).toBeDefined();
    expect(context.page.url).toBeTruthy();
    expect(context.page.title).toBeTruthy();
  });

  it('should detect browser capabilities', () => {
    const context = sdk.context.get();

    expect(context.capabilities).toBeDefined();
    expect(typeof context.capabilities.cookies).toBe('boolean');
    expect(typeof context.capabilities.localStorage).toBe('boolean');
    expect(typeof context.capabilities.sessionStorage).toBe('boolean');
  });

  it('should handle query parameters correctly', () => {
    // Navigate to URL with query params (simulated via window.history)
    window.history.pushState({}, '', '?utm_source=test&utm_campaign=e2e');

    const context = sdk.context.get();

    expect(context.page.url).toContain('utm_source=test');
    expect(context.page.url).toContain('utm_campaign=e2e');

    // Clean up
    window.history.pushState({}, '', '/');
  });

  it('should handle hash fragments', () => {
    window.location.hash = '#test-section';

    const context = sdk.context.get();

    expect(context.page.url).toContain('#test-section');

    // Clean up
    window.location.hash = '';
  });

  it('should track referrer', () => {
    const context = sdk.context.get();

    // Referrer might be empty in test environment
    expect(context.page.referrer).toBeDefined();
  });

  it('should refresh context on demand', () => {
    const _context1 = sdk.context.get();

    // Make a change to the page
    document.title = 'Modified Title';

    // Refresh context to pick up changes
    sdk.context.refresh();

    // Get updated context
    const context2 = sdk.context.get();

    expect(context2.page.title).toBe('Modified Title');
  });
});
