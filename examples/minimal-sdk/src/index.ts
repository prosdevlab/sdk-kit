/**
 * Minimal SDK Example
 *
 * This example demonstrates all core features of SDK Kit:
 * - Plugin registration
 * - Configuration management
 * - Event handling
 * - Public API exposure
 * - Lifecycle management
 */

import { SDK } from '@lytics/sdk-kit';
import { analyticsPlugin } from './plugins/analytics';
import { loggerPlugin } from './plugins/logger';
import { monitorPlugin } from './plugins/monitor';

// Extend SDK type to include plugin methods
declare module '@lytics/sdk-kit' {
  interface SDK {
    // Logger methods
    debug(message: string, data?: any): void;
    info(message: string, data?: any): void;
    warn(message: string, data?: any): void;
    error(message: string, data?: any): void;
    getLogs(): string[];

    // Analytics methods
    track(eventName: string, properties?: Record<string, any>): void;
    identify(userId: string, traits?: Record<string, any>): void;
    page(pageName: string, properties?: Record<string, any>): void;
    flush(): Promise<void>;

    // Monitor methods
    getStats(): Record<string, number>;
    resetStats(): void;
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

  // Register plugins
  sdk.use(loggerPlugin).use(analyticsPlugin).use(monitorPlugin);

  return sdk;
}

/**
 * Demo: Run the SDK
 */
async function demo() {
  console.log('='.repeat(60));
  console.log('SDK Kit - Minimal Example');
  console.log('='.repeat(60));
  console.log();

  // Create SDK with custom config
  const sdk = createMySDK({
    logger: {
      level: 'debug',
      prefix: '[MySDK]',
    },
    analytics: {
      endpoint: 'https://my-analytics.example.com/events',
      batchSize: 3, // Flush after 3 events
    },
    monitor: {
      verbose: true,
    },
  });

  // Subscribe to events before init
  sdk.on('sdk:ready', () => {
    console.log('\n✅ SDK is ready!\n');
  });

  sdk.on('analytics:tracked', (event: any) => {
    console.log(`📊 Event tracked: ${event.name}`);
  });

  // Initialize SDK
  await sdk.init();

  // Use logger methods (from loggerPlugin)
  sdk.info('SDK initialized successfully');
  sdk.debug('Debug information', { timestamp: Date.now() });

  // Use analytics methods (from analyticsPlugin)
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
    referrer: document?.referrer || 'direct',
  });

  sdk.track('form_submitted', {
    form: 'newsletter',
  });

  // This should trigger auto-flush (batch size = 3)
  console.log('\n⏱️  Waiting for auto-flush...\n');
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // Check monitoring stats
  const stats = sdk.getStats();
  console.log('\n📈 Monitoring Stats:');
  console.log(stats);

  // Get all logs
  console.log('\n📝 All Logs:');
  const logs = sdk.getLogs();
  logs.forEach((log) => console.log(log));

  // Demonstrate configuration access
  console.log('\n⚙️  Configuration:');
  console.log('Analytics endpoint:', sdk.get('analytics.endpoint'));
  console.log('Logger level:', sdk.get('logger.level'));

  // Update config at runtime
  sdk.set('logger.level', 'warn');
  sdk.debug('This will not be logged (level is now warn)');
  sdk.warn('This warning will be logged');

  // Cleanup
  console.log('\n🧹 Destroying SDK...');
  await sdk.destroy();

  console.log('\n✅ Demo complete!');
  console.log('='.repeat(60));
}

// Run demo if this is the main module
// Uncomment to run: demo().catch(console.error);

export { analyticsPlugin, loggerPlugin, monitorPlugin };
