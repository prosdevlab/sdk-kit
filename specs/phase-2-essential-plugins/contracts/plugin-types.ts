/**
 * Phase 2 Plugin Type Contracts
 *
 * These type definitions serve as the contract for Phase 2 essential plugins.
 * They define the expected API surface, configuration, and events for each plugin.
 */

// ============================================================================
// Storage Plugin
// ============================================================================

export interface StorageBackend {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  clear(): void;
}

export interface StorageOptions {
  backend?: 'localStorage' | 'sessionStorage' | 'cookie' | 'memory';
  ttl?: number; // Time to live in seconds
  namespace?: string;
  // Cookie-specific options
  domain?: string;
  path?: string;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
}

export interface StoragePlugin {
  set(key: string, value: unknown, options?: StorageOptions): void;
  get<T = unknown>(key: string, options?: Pick<StorageOptions, 'backend'>): T | null;
  remove(key: string, options?: Pick<StorageOptions, 'backend'>): void;
  clear(options?: Pick<StorageOptions, 'backend'>): void;
}

// ============================================================================
// Consent Plugin
// ============================================================================

export type ConsentStatus = 'granted' | 'denied' | 'pending';
export type ConsentCategory = 'necessary' | 'analytics' | 'marketing' | 'preferences';

export interface ConsentState {
  [category: string]: ConsentStatus;
}

export interface ConsentPlugin {
  isGranted(category: ConsentCategory): boolean;
  isDenied(category: ConsentCategory): boolean;
  isPending(category: ConsentCategory): boolean;
  waitForConsent(category: ConsentCategory, timeout?: number): Promise<boolean>;
  getState(): ConsentState;
  // Events emitted:
  // - 'consent:granted' with categories: ConsentCategory[]
  // - 'consent:denied' with categories: ConsentCategory[]
  // - 'consent:updated' with state: ConsentState
}

// ============================================================================
// Context Plugin
// ============================================================================

export interface PageContext {
  url: string;
  path: string;
  query: Record<string, string>;
  hash: string;
  referrer: string;
  title: string;
}

export interface DeviceContext {
  type: 'mobile' | 'tablet' | 'desktop';
  os: string;
  osVersion: string;
  browser: string;
  browserVersion: string;
}

export interface ScreenContext {
  width: number;
  height: number;
  availWidth: number;
  availHeight: number;
  colorDepth: number;
  pixelRatio: number;
}

export interface EnvironmentContext {
  timezone: string;
  language: string;
  languages: string[];
  cookieEnabled: boolean;
  doNotTrack: boolean;
}

export interface Context {
  page: PageContext;
  device: DeviceContext;
  screen: ScreenContext;
  environment: EnvironmentContext;
  timestamp: number;
}

export interface ContextPlugin {
  get(): Context;
  getPage(): PageContext;
  getDevice(): DeviceContext;
  getScreen(): ScreenContext;
  getEnvironment(): EnvironmentContext;
  refresh(): void; // Re-capture context
}

// ============================================================================
// Poll Plugin
// ============================================================================

export interface PollOptions {
  timeout?: number; // Max time to wait (ms)
  interval?: number; // Check interval (ms)
  immediate?: boolean; // Check immediately before first interval
}

export type PollCondition = () => boolean;

export interface PollPlugin {
  waitFor(condition: PollCondition, options?: PollOptions): Promise<boolean>;
  element(selector: string, options?: PollOptions): Promise<Element | null>;
  global(path: string, options?: PollOptions): Promise<unknown>;
  // Example: sdk.poll.global('window.jQuery') waits for jQuery
}

// ============================================================================
// Queue Plugin
// ============================================================================

export interface QueueItem {
  id?: string;
  data: unknown;
  timestamp: number;
  retries?: number;
}

export interface QueueConfig {
  maxSize?: number; // Max items before auto-flush
  flushInterval?: number; // Auto-flush interval (ms)
  persist?: boolean; // Persist to storage
  maxRetries?: number; // Max retry attempts
}

export interface QueuePlugin {
  add(data: unknown): string; // Returns item ID
  remove(id: string): boolean;
  flush(): Promise<void>;
  clear(): void;
  size(): number;
  configure(config: QueueConfig): void;
  // Events emitted:
  // - 'queue:add' with item: QueueItem
  // - 'queue:flush' with items: QueueItem[]
  // - 'queue:error' with error: Error
}

// ============================================================================
// Transport Plugin
// ============================================================================

export type TransportMethod = 'fetch' | 'beacon' | 'pixel' | 'xhr';

export interface TransportRequest {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  data?: unknown;
  headers?: Record<string, string>;
  transport?: TransportMethod;
  timeout?: number;
  retries?: number;
}

export interface TransportResponse {
  ok: boolean;
  status: number;
  data?: unknown;
  error?: Error;
}

export interface TransportPlugin {
  send(request: TransportRequest): Promise<TransportResponse>;
  configure(options: {
    defaultTransport?: TransportMethod;
    defaultTimeout?: number;
    defaultRetries?: number;
    beforeSend?: (request: TransportRequest) => TransportRequest | Promise<TransportRequest>;
    afterSend?: (response: TransportResponse) => void;
  }): void;
  // Events emitted:
  // - 'transport:send' with request: TransportRequest
  // - 'transport:success' with response: TransportResponse
  // - 'transport:error' with error: Error
}

// ============================================================================
// Plugin Configuration Types
// ============================================================================

export interface StoragePluginConfig {
  storage?: {
    defaultBackend?: 'localStorage' | 'sessionStorage' | 'cookie';
    namespace?: string;
    cookieDefaults?: {
      domain?: string;
      path?: string;
      secure?: boolean;
      sameSite?: 'strict' | 'lax' | 'none';
    };
  };
}

export interface ConsentPluginConfig {
  consent?: {
    defaultStatus?: ConsentStatus;
    categories?: ConsentCategory[];
    platform?: 'onetrust' | 'cookiebot' | 'custom';
  };
}

export interface ContextPluginConfig {
  context?: {
    autoCapture?: boolean;
    captureOnInit?: boolean;
  };
}

export interface PollPluginConfig {
  poll?: {
    defaultTimeout?: number;
    defaultInterval?: number;
  };
}

export interface QueuePluginConfig {
  queue?: QueueConfig;
}

export interface TransportPluginConfig {
  transport?: {
    defaultTransport?: TransportMethod;
    defaultTimeout?: number;
    defaultRetries?: number;
  };
}

// Combined config for all Phase 2 plugins
export interface Phase2PluginsConfig
  extends StoragePluginConfig,
    ConsentPluginConfig,
    ContextPluginConfig,
    PollPluginConfig,
    QueuePluginConfig,
    TransportPluginConfig {}
