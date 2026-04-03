/**
 * Minimal SDK Example
 *
 * This example demonstrates:
 * 1. Custom plugin development (logger, analytics, monitor)
 * 2. Essential plugins from @prosdevlab/sdk-kit-plugins
 * 3. Real-world patterns (consent-aware tracking, context collection, etc.)
 */

import { SDK } from '@prosdevlab/sdk-kit';
import type {
  ConsentPlugin,
  ContextPlugin,
  PollPlugin,
  QueuePlugin,
  StoragePlugin,
  TransportPlugin,
} from '@prosdevlab/sdk-kit-plugins';
import {
  consentPlugin,
  contextPlugin,
  pollPlugin,
  queuePlugin,
  storagePlugin,
  transportPlugin,
} from '@prosdevlab/sdk-kit-plugins';
import { analyticsPlugin } from './plugins/analytics';
import { loggerPlugin } from './plugins/logger';
import { monitorPlugin } from './plugins/monitor';

// Extend SDK type to include all plugin methods
declare module '@prosdevlab/sdk-kit' {
  interface SDK {
    // Custom plugin methods
    debug(message: string, data?: any): void;
    info(message: string, data?: any): void;
    warn(message: string, data?: any): void;
    error(message: string, data?: any): void;
    getLogs(): string[];
    track(eventName: string, properties?: Record<string, any>): void;
    identify(userId: string, traits?: Record<string, any>): void;
    page(pageName: string, properties?: Record<string, any>): void;
    flush(): Promise<void>;
    getStats(): Record<string, number>;
    resetStats(): void;

    // Essential plugin methods
    storage: StoragePlugin;
    consent: ConsentPlugin;
    context: ContextPlugin;
    poll: PollPlugin;
    queue: QueuePlugin;
    transport: TransportPlugin;
  }
}

/**
 * Create and export the SDK instance
 */
export function createMySDK(config?: Record<string, any>) {
  const sdk = new SDK({
    name: 'minimal-sdk-example',
    version: '1.0.0',
    ...config,
  });

  // Register essential plugins first (other plugins may depend on them)
  sdk
    .use(storagePlugin)
    .use(consentPlugin)
    .use(contextPlugin)
    .use(pollPlugin)
    .use(queuePlugin)
    .use(transportPlugin);

  // Register custom plugins
  sdk.use(loggerPlugin).use(analyticsPlugin).use(monitorPlugin);

  return sdk;
}

/**
 * Demo: Run the SDK with Essential Plugins
 */
async function _demoEssentialPlugins() {
  console.log('='.repeat(60));
  console.log('SDK Kit - Essential Plugins Demo');
  console.log('='.repeat(60));
  console.log();

  const sdk = createMySDK({
    // Storage config
    storage: {
      namespace: 'myapp',
      defaultBackend: 'localStorage',
    },
    // Consent config
    consent: {
      persist: true,
      storageBackend: 'localStorage',
    },
    // Queue config
    queue: {
      maxSize: 5,
      flushInterval: 3000,
      persist: true,
    },
    // Transport config
    transport: {
      retries: 2,
      timeout: 5000,
    },
  });

  // Subscribe to events
  sdk.on('sdk:ready', () => {
    console.log('✅ SDK is ready!\n');
  });

  // Initialize SDK
  await sdk.init();

  // ===== STORAGE PLUGIN DEMO =====
  console.log('📦 Storage Plugin Demo');
  console.log('-'.repeat(60));

  // Set values in different backends
  sdk.storage.set('user_id', 'user-123', { backend: 'localStorage' });
  sdk.storage.set('session_id', 'session-456', { backend: 'sessionStorage' });
  sdk.storage.set(
    'preference',
    { theme: 'dark', notifications: true },
    {
      backend: 'cookie',
      ttl: 86400,
    }
  ); // 1 day

  // Get values
  console.log('localStorage user_id:', sdk.storage.get('user_id'));
  console.log('sessionStorage session_id:', sdk.storage.get('session_id'));
  console.log('cookie preference:', sdk.storage.get('preference', { backend: 'cookie' }));
  console.log();

  // ===== CONSENT PLUGIN DEMO =====
  console.log('🔒 Consent Plugin Demo');
  console.log('-'.repeat(60));

  // Check initial consent state
  console.log('Analytics consent:', sdk.consent.isGranted('analytics') ? 'granted' : 'pending');
  console.log('Marketing consent:', sdk.consent.isGranted('marketing') ? 'granted' : 'pending');

  // Grant consent
  sdk.consent.grant(['analytics', 'functional']);
  console.log('\n✅ Granted: analytics, functional');
  console.log('Analytics consent:', sdk.consent.isGranted('analytics') ? 'granted' : 'pending');
  console.log('Marketing consent:', sdk.consent.isGranted('marketing') ? 'granted' : 'pending');
  console.log();

  // ===== CONTEXT PLUGIN DEMO =====
  console.log('🌍 Context Plugin Demo');
  console.log('-'.repeat(60));

  const context = sdk.context.get();
  console.log('Page URL:', context.page.url);
  console.log('Device type:', context.device.type);
  console.log('Screen size:', `${context.screen.width}x${context.screen.height}`);
  console.log('Language:', context.environment.language);
  console.log('Timezone offset:', context.environment.timezoneOffset);
  console.log();

  // ===== POLL PLUGIN DEMO =====
  console.log('⏳ Poll Plugin Demo');
  console.log('-'.repeat(60));

  // Simulate waiting for a condition
  console.log('Waiting for storage to be ready...');
  const storageReady = await sdk.poll.waitFor(() => sdk.storage !== undefined, {
    timeout: 1000,
  });
  console.log('Storage ready:', storageReady ? '✅' : '❌');
  console.log();

  // ===== QUEUE + TRANSPORT DEMO =====
  console.log('🚀 Queue + Transport Demo');
  console.log('-'.repeat(60));

  // Set up queue flushing with consent awareness
  sdk.on('queue:flush', async ({ items }) => {
    // Only send if analytics consent is granted
    if (sdk.consent.isGranted('analytics')) {
      console.log(`📤 Flushing ${items.length} events...`);

      // Get context and attach to payload
      const contextData = sdk.context.get();

      try {
        const response = await sdk.transport.send({
          url: 'https://api.example.com/events',
          method: 'POST',
          data: {
            events: items,
            context: contextData,
          },
        });

        if (response.ok) {
          console.log('✅ Events sent successfully');
        } else {
          console.log('❌ Failed to send events:', response.error?.message);
        }
      } catch (error) {
        console.log('❌ Transport error:', (error as Error).message);
      }
    } else {
      console.log('⏸️  Events queued (awaiting consent)');
    }
  });

  // Add events to queue
  sdk.queue.add({ event: 'page_view', page: '/home' });
  sdk.queue.add({ event: 'button_click', button: 'sign_up' });
  sdk.queue.add({ event: 'form_submit', form: 'newsletter' });

  console.log(`Queue size: ${sdk.queue.size()} events`);
  console.log();

  // ===== INTEGRATION WITH CUSTOM PLUGINS =====
  console.log('🔗 Integration with Custom Plugins');
  console.log('-'.repeat(60));

  // Use custom analytics plugin with essential plugins
  sdk.identify('user-123', {
    name: 'John Doe',
    email: 'john@example.com',
  });

  sdk.track('button_clicked', {
    button: 'cta',
    page: '/home',
  });

  // The analytics plugin will use queue + transport automatically
  console.log('Custom analytics events tracked');
  console.log();

  // ===== WAIT FOR CONSENT DEMO =====
  console.log('⏱️  waitForConsent Demo');
  console.log('-'.repeat(60));

  // Grant marketing consent after a delay (simulate user action)
  setTimeout(() => {
    console.log('User granted marketing consent');
    sdk.consent.grant('marketing');
  }, 500);

  // Wait for consent before proceeding
  console.log('Waiting for marketing consent...');
  const marketingGranted = await sdk.consent.waitForConsent('marketing', {
    timeout: 2000,
  });
  console.log('Marketing consent:', marketingGranted ? 'granted ✅' : 'denied ❌');
  console.log();

  // ===== MONITORING =====
  console.log('📊 Monitoring Stats');
  console.log('-'.repeat(60));
  const stats = sdk.getStats();
  console.log(stats);
  console.log();

  // ===== CLEANUP =====
  console.log('🧹 Cleanup');
  console.log('-'.repeat(60));
  console.log('Flushing remaining events...');
  sdk.queue.flush();

  // Wait a bit for flush to complete
  await new Promise((resolve) => setTimeout(resolve, 500));

  console.log('Destroying SDK...');
  await sdk.destroy();

  console.log('\n✅ Demo complete!');
  console.log('='.repeat(60));
}

/**
 * Demo: Run the SDK with Custom Plugins Only
 */
async function _demoCustomPlugins() {
  console.log('='.repeat(60));
  console.log('SDK Kit - Custom Plugins Demo');
  console.log('='.repeat(60));
  console.log();

  // Create SDK with only custom plugins
  const sdk = new SDK({
    name: 'minimal-sdk-example',
    version: '1.0.0',
    logger: {
      level: 'debug',
      prefix: '[MySDK]',
    },
    analytics: {
      endpoint: 'https://my-analytics.example.com/events',
      batchSize: 3,
    },
    monitor: {
      verbose: true,
    },
  });

  // Register only custom plugins
  sdk.use(loggerPlugin).use(analyticsPlugin).use(monitorPlugin);

  // Subscribe to events
  sdk.on('sdk:ready', () => {
    console.log('\n✅ SDK is ready!\n');
  });

  sdk.on('analytics:tracked', (event: any) => {
    console.log(`📊 Event tracked: ${event.name}`);
  });

  // Initialize SDK
  await sdk.init();

  // Use logger methods
  sdk.info('SDK initialized successfully');
  sdk.debug('Debug information', { timestamp: Date.now() });

  // Use analytics methods
  sdk.identify('user-123', {
    name: 'John Doe',
    email: 'john@example.com',
  });

  sdk.track('button_clicked', {
    button: 'sign_up',
    page: '/home',
  });

  sdk.page('Home Page', {
    path: '/home',
    referrer: 'direct',
  });

  sdk.track('form_submitted', {
    form: 'newsletter',
  });

  // Wait for auto-flush
  console.log('\n⏱️  Waiting for auto-flush...\n');
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Check monitoring stats
  const stats = sdk.getStats();
  console.log('\n📈 Monitoring Stats:');
  console.log(stats);

  // Get all logs
  console.log('\n📝 All Logs:');
  const logs = sdk.getLogs();
  for (const log of logs) {
    console.log(log);
  }

  // Cleanup
  console.log('\n🧹 Destroying SDK...');
  await sdk.destroy();

  console.log('\n✅ Demo complete!');
  console.log('='.repeat(60));
}

// Export everything for use in other files
export {
  analyticsPlugin,
  consentPlugin,
  contextPlugin,
  loggerPlugin,
  monitorPlugin,
  pollPlugin,
  queuePlugin,
  storagePlugin,
  transportPlugin,
};

// Run demos if this is the main module
// Uncomment one of these to run:
// _demoEssentialPlugins().catch(console.error);
// _demoCustomPlugins().catch(console.error);
