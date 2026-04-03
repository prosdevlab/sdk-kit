import { SDK } from '@prosdevlab/sdk-kit';
import { type PollPlugin, pollPlugin } from '@prosdevlab/sdk-kit-plugins';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/**
 * E2E tests for Poll Plugin - External Script Loading
 *
 * Tests waiting for external scripts that jsdom cannot properly simulate:
 * - Waiting for third-party CDN scripts
 * - Waiting for global variables to be defined
 * - Waiting for DOM elements
 * - Timeout handling
 */

interface SDKWithPoll extends SDK {
  poll: PollPlugin;
}

describe('Poll Plugin - External Script Loading (E2E)', () => {
  let sdk: SDKWithPoll;

  beforeEach(async () => {
    // Create SDK instance
    const newSdk = new SDK();
    newSdk.use(pollPlugin);
    await newSdk.init();
    sdk = newSdk as SDKWithPoll;
  });

  afterEach(() => {
    sdk?.destroy();
    // Clean up any test globals
    delete (window as any).MyExternalLib;
    delete (window as any).OneTrust;
    document.getElementById('dynamic-element')?.remove();
  });

  it('should wait for global variable to be defined', async () => {
    // Start polling for a global variable
    const pollPromise = sdk.poll.global('MyExternalLib', { interval: 50, timeout: 2000 });

    // Simulate external script loading after 100ms
    setTimeout(() => {
      (window as any).MyExternalLib = { version: '1.0.0' };
    }, 100);

    // Poll should resolve with the value
    const result = await pollPromise;
    expect(result).toEqual({ version: '1.0.0' });

    // Verify the global is accessible
    expect((window as any).MyExternalLib).toEqual({ version: '1.0.0' });
  });

  it('should wait for DOM element to appear', async () => {
    // Start polling for an element
    const pollPromise = sdk.poll.element('#dynamic-element', { interval: 50, timeout: 2000 });

    // Add the element after 100ms
    setTimeout(() => {
      const div = document.createElement('div');
      div.id = 'dynamic-element';
      div.textContent = 'Dynamic Content';
      document.body.appendChild(div);
    }, 100);

    // Poll should resolve with the element
    const result = await pollPromise;
    expect(result).toBeTruthy();
    expect(result?.id).toBe('dynamic-element');

    // Verify the element exists
    const element = document.getElementById('dynamic-element');
    expect(element).toBeTruthy();
    expect(element?.textContent).toBe('Dynamic Content');
  });

  it('should handle timeout when condition never met', async () => {
    // Poll for something that will never exist
    const result = await sdk.poll.global('NonExistentLib', { interval: 50, timeout: 200 });

    // Should resolve with null on timeout
    expect(result).toBeNull();
  });

  it('should resolve immediately if condition already met', async () => {
    // Set up the global first
    (window as any).MyExternalLib = { version: '1.0.0' };

    // Poll should resolve immediately with the value
    const startTime = Date.now();
    const result = await sdk.poll.global('MyExternalLib', { interval: 50, timeout: 2000 });
    const elapsed = Date.now() - startTime;

    expect(result).toEqual({ version: '1.0.0' });
    expect(elapsed).toBeLessThan(50); // Should be almost immediate
  });

  it('should wait for multiple conditions in sequence', async () => {
    // Poll for first condition
    const poll1 = sdk.poll.global('Library1', { interval: 50, timeout: 2000 });

    setTimeout(() => {
      (window as any).Library1 = true;
    }, 100);

    const result1 = await poll1;
    expect(result1).toBe(true);

    // Then poll for second condition
    const poll2 = sdk.poll.global('Library2', { interval: 50, timeout: 2000 });

    setTimeout(() => {
      (window as any).Library2 = true;
    }, 100);

    const result2 = await poll2;
    expect(result2).toBe(true);

    // Clean up
    delete (window as any).Library1;
    delete (window as any).Library2;
  });

  it('should handle custom wait conditions', async () => {
    // Wait for a custom condition function
    const pollPromise = sdk.poll.waitFor(
      () => {
        return document.querySelectorAll('.item').length >= 3;
      },
      { interval: 50, timeout: 2000 }
    );

    // Add items gradually
    setTimeout(() => {
      const item1 = document.createElement('div');
      item1.className = 'item';
      document.body.appendChild(item1);
    }, 50);

    setTimeout(() => {
      const item2 = document.createElement('div');
      item2.className = 'item';
      document.body.appendChild(item2);
    }, 100);

    setTimeout(() => {
      const item3 = document.createElement('div');
      item3.className = 'item';
      document.body.appendChild(item3);
    }, 150);

    // Should resolve when 3 items exist
    const result = await pollPromise;
    expect(result).toBe(true);
    expect(document.querySelectorAll('.item').length).toBe(3);

    // Clean up
    document.querySelectorAll('.item').forEach((el) => {
      el.remove();
    });
  });

  it('should simulate waiting for OneTrust script', async () => {
    // This simulates a real-world scenario: waiting for OneTrust consent management
    const pollPromise = sdk.poll.global('OneTrust', { interval: 50, timeout: 2000 });

    // Simulate OneTrust loading
    setTimeout(() => {
      (window as any).OneTrust = {
        OnConsentChanged: (callback: () => void) => {
          // Simulate consent callback
          setTimeout(callback, 50);
        },
        IsAlertBoxClosed: () => true,
      };
    }, 100);

    const result = await pollPromise;
    expect(result).toBeDefined();
    expect((window as any).OneTrust).toBeDefined();
    expect(typeof (window as any).OneTrust.OnConsentChanged).toBe('function');
  });

  it('should emit events during polling', async () => {
    const events: string[] = [];

    // Listen for poll events
    sdk.on('poll:started', () => events.push('started'));
    sdk.on('poll:succeeded', () => events.push('succeeded'));

    // Start polling
    const pollPromise = sdk.poll.global('TestLib', { interval: 50, timeout: 2000 });

    setTimeout(() => {
      (window as any).TestLib = true;
    }, 150);

    await pollPromise;

    // Verify events were emitted
    expect(events).toContain('started');
    expect(events).toContain('succeeded');

    // Clean up
    delete (window as any).TestLib;
  });
});
