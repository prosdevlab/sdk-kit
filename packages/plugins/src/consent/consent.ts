/**
 * Consent Plugin
 *
 * Manages user consent for different data collection categories.
 * Implements state-based consent with battle-tested patterns:
 * - Inferred consent (auto opt-in if storage exists)
 * - Storage persistence
 * - Nuclear opt-out (delete everything)
 * - Platform adapters (OneTrust, Cookiebot)
 * - Consent-aware queuing
 */

import type { Config } from '@prosdevlab/sdk-kit';

/**
 * Consent status for a category
 */
export type ConsentStatus = 'granted' | 'denied' | 'pending';

/**
 * Standard consent categories
 */
export type ConsentCategory =
  | 'necessary' // Always granted (required for basic functionality)
  | 'functional' // Preferences, settings
  | 'analytics' // Analytics, tracking
  | 'marketing' // Advertising, remarketing
  | 'social'; // Social media integrations

/**
 * Consent state (category -> status)
 */
export interface ConsentState {
  [category: string]: ConsentStatus;
}

/**
 * Metadata about when/how consent was given
 */
export interface ConsentMetadata {
  grantedAt?: number; // Timestamp
  deniedAt?: number; // Timestamp
  policyVersion?: string; // Policy version
  method?: 'banner' | 'settings' | 'api' | 'inferred'; // How consent was given
}

/**
 * Full consent record with metadata
 */
export interface ConsentRecord {
  status: ConsentStatus;
  metadata?: ConsentMetadata;
}

/**
 * Consent plugin configuration
 */
export interface ConsentPluginConfig {
  consent?: {
    // Default status for each category
    defaults?: {
      [category in ConsentCategory]?: ConsentStatus;
    };
    // Storage key for persistence
    storageKey?: string; // Default: '_sdk_consent'
    // Storage backend ('cookie' or 'localStorage')
    storageBackend?: 'cookie' | 'localStorage'; // Default: 'cookie'
    // Storage TTL in seconds (default: 1 year)
    storageTTL?: number; // Default: 31536000
    // Current policy version
    policyVersion?: string;
    // Infer consent from existing storage
    inferConsent?: boolean; // Default: true
    // Platform adapter ('onetrust', 'cookiebot', 'usercentrics', or null for manual)
    platform?: 'onetrust' | 'cookiebot' | 'usercentrics' | null;
    // Platform-specific config
    platformConfig?: {
      // OneTrust category mapping (OneTrust ID -> SDK category)
      onetrust?: {
        categoryMap?: Record<string, ConsentCategory>;
      };
      // Cookiebot category mapping
      cookiebot?: {
        categoryMap?: Record<string, ConsentCategory>;
      };
    };
  };
}

/**
 * Consent plugin API
 */
export interface ConsentPlugin {
  /** Check if consent granted for a category */
  isGranted(category: ConsentCategory | string): boolean;

  /** Check if consent denied for a category */
  isDenied(category: ConsentCategory | string): boolean;

  /** Check if consent pending for a category */
  isPending(category: ConsentCategory | string): boolean;

  /** Grant consent for one or more categories */
  grant(
    categories: ConsentCategory | ConsentCategory[] | string | string[],
    metadata?: ConsentMetadata
  ): void;

  /** Deny consent for one or more categories */
  deny(
    categories: ConsentCategory | ConsentCategory[] | string | string[],
    metadata?: ConsentMetadata
  ): void;

  /** Wait for consent decision (promise-based) */
  waitForConsent(
    category: ConsentCategory | string,
    options?: { timeout?: number }
  ): Promise<boolean>;

  /** Get current consent state */
  getState(): ConsentState;

  /** Get consent metadata for a category */
  getMetadata(category: ConsentCategory | string): ConsentMetadata | null;

  /** Check if consent is current version */
  isCurrentVersion(category: ConsentCategory | string, version: string): boolean;

  /** Revoke ALL consent (nuclear opt-out) */
  revoke(): void;

  // Events emitted:
  // - 'consent:granted' with { categories: string[], metadata: ConsentMetadata }
  // - 'consent:denied' with { categories: string[], metadata: ConsentMetadata }
  // - 'consent:updated' with { state: ConsentState }
  // - 'consent:inferred' with { categories: string[] }
  // - 'consent:platform-detected' with { platform: string }
}

/**
 * Internal state
 */
interface State {
  config: Required<NonNullable<ConsentPluginConfig['consent']>>;
  state: Record<string, ConsentRecord>;
  waiters: Map<
    string,
    Array<{ resolve: (granted: boolean) => void; timeout: ReturnType<typeof setTimeout> }>
  >;
}

/**
 * Default consent state (necessary always granted)
 */
const DEFAULT_STATE: ConsentState = {
  necessary: 'granted',
  functional: 'pending',
  analytics: 'pending',
  marketing: 'pending',
  social: 'pending',
};

/**
 * Consent Plugin
 */
export default function consentPlugin(plugin: any, instance: any, config: Config): void {
  plugin.ns('consent');

  // Internal state (will be initialized in sdk:init)
  const state: State = {
    config: {
      defaults: DEFAULT_STATE,
      storageKey: '_sdk_consent',
      storageBackend: 'cookie',
      storageTTL: 365 * 24 * 60 * 60,
      policyVersion: '1.0',
      inferConsent: true,
      platform: null,
      platformConfig: {},
    },
    state: {},
    waiters: new Map(),
  };

  /**
   * Initialize state from config (called after config is merged)
   */
  function initializeState(): void {
    // Read user config (now merged)
    const userConfig = config.get('consent') || {};

    // Update config
    state.config = {
      defaults: userConfig.defaults !== undefined ? userConfig.defaults : DEFAULT_STATE,
      storageKey: userConfig.storageKey !== undefined ? userConfig.storageKey : '_sdk_consent',
      storageBackend:
        userConfig.storageBackend !== undefined ? userConfig.storageBackend : 'cookie',
      storageTTL: userConfig.storageTTL !== undefined ? userConfig.storageTTL : 365 * 24 * 60 * 60,
      policyVersion: userConfig.policyVersion !== undefined ? userConfig.policyVersion : '1.0',
      inferConsent: userConfig.inferConsent !== undefined ? userConfig.inferConsent : true,
      platform: userConfig.platform !== undefined ? userConfig.platform : null,
      platformConfig: userConfig.platformConfig !== undefined ? userConfig.platformConfig : {},
    };

    // Try to load from cookie first (always try to restore if cookie exists)
    const loaded = loadConsent();

    if (!loaded) {
      // No saved consent, initialize with defaults
      for (const [category, status] of Object.entries(state.config.defaults)) {
        state.state[category] = {
          status: status as ConsentStatus,
          metadata: {},
        };
      }
    }
  }

  // Initialize on SDK init (after config is merged)
  instance.on('sdk:init', () => {
    initializeState();
  });

  /**
   * Persist consent state to storage
   */
  function persistConsent(): void {
    if (!instance.storage) {
      console.warn('[Consent] Storage plugin not available, cannot persist consent');
      return;
    }

    try {
      const data = {
        state: Object.fromEntries(
          Object.entries(state.state).map(([cat, record]) => [
            cat,
            { status: record.status, metadata: record.metadata },
          ])
        ),
        version: state.config.policyVersion,
      };

      instance.storage.set(state.config.storageKey, data, {
        backend: state.config.storageBackend,
        ttl: state.config.storageTTL,
      });
    } catch (error) {
      console.error('[Consent] Failed to persist consent:', error);
    }
  }

  /**
   * Load consent state from storage
   */
  function loadConsent(): boolean {
    if (!instance.storage) {
      return false;
    }

    try {
      const data = instance.storage.get(state.config.storageKey, {
        backend: state.config.storageBackend,
      }) as {
        state: Record<string, ConsentRecord>;
        version: string;
      } | null;

      if (!data || !data.state) {
        return false;
      }

      // Restore state
      state.state = data.state;

      return true;
    } catch (error) {
      console.error('[Consent] Failed to load consent:', error);
      return false;
    }
  }

  /**
   * Emit inferred consent event (if consent was loaded from cookie)
   */
  function emitInferredConsent(): void {
    if (!state.config.inferConsent) {
      return;
    }

    // Check if we have any granted categories (besides defaults)
    const grantedCategories = Object.entries(state.state)
      .filter(([, record]) => record.status === 'granted')
      .map(([category]) => category);

    // If we have more than just 'necessary' granted, it was inferred from cookie
    if (
      grantedCategories.length > 1 ||
      (grantedCategories.length === 1 && grantedCategories[0] !== 'necessary')
    ) {
      plugin.emit('consent:inferred', {
        categories: grantedCategories,
        metadata: { method: 'inferred' },
      });
    }
  }

  /**
   * Normalize categories to array
   */
  function normalizeCategories(
    categories: ConsentCategory | ConsentCategory[] | string | string[]
  ): string[] {
    return Array.isArray(categories) ? categories : [categories];
  }

  /**
   * Resolve waiters for a category
   */
  function resolveWaiters(category: string, granted: boolean): void {
    const waiters = state.waiters.get(category);
    if (!waiters) return;

    for (const waiter of waiters) {
      clearTimeout(waiter.timeout);
      waiter.resolve(granted);
    }

    state.waiters.delete(category);
  }

  /**
   * Grant consent for categories
   */
  function grant(
    categories: ConsentCategory | ConsentCategory[] | string | string[],
    metadata: ConsentMetadata = {}
  ): void {
    const cats = normalizeCategories(categories);
    const now = Date.now();

    for (const category of cats) {
      if (!state.state[category]) {
        state.state[category] = {
          status: 'granted',
          metadata: {},
        };
      }

      state.state[category].status = 'granted';
      state.state[category].metadata = {
        ...state.state[category].metadata,
        ...metadata,
        grantedAt: now,
      };

      // Resolve any waiters
      resolveWaiters(category, true);
    }

    // Persist
    persistConsent();

    // Emit events
    plugin.emit('consent:granted', {
      categories: cats,
      metadata: {
        ...metadata,
        grantedAt: now,
        policyVersion: state.config.policyVersion,
      },
    });

    plugin.emit('consent:updated', {
      state: Object.fromEntries(
        Object.entries(state.state).map(([cat, record]) => [cat, record.status])
      ),
    });
  }

  /**
   * Deny consent for categories
   */
  function deny(
    categories: ConsentCategory | ConsentCategory[] | string | string[],
    metadata: ConsentMetadata = {}
  ): void {
    const cats = normalizeCategories(categories);
    const now = Date.now();

    for (const category of cats) {
      if (!state.state[category]) {
        state.state[category] = {
          status: 'denied',
          metadata: {},
        };
      }

      state.state[category].status = 'denied';
      state.state[category].metadata = {
        ...state.state[category].metadata,
        ...metadata,
        deniedAt: now,
      };

      // Resolve any waiters
      resolveWaiters(category, false);
    }

    // Persist
    persistConsent();

    // Emit events
    plugin.emit('consent:denied', {
      categories: cats,
      metadata: {
        ...metadata,
        deniedAt: now,
        policyVersion: state.config.policyVersion,
      },
    });

    plugin.emit('consent:updated', {
      state: Object.fromEntries(
        Object.entries(state.state).map(([cat, record]) => [cat, record.status])
      ),
    });
  }

  /**
   * Wait for consent decision
   */
  function waitForConsent(
    category: ConsentCategory | string,
    options: { timeout?: number } = {}
  ): Promise<boolean> {
    const { timeout = 5000 } = options;

    // Check current state
    const record = state.state[category];
    if (record) {
      if (record.status === 'granted') return Promise.resolve(true);
      if (record.status === 'denied') return Promise.resolve(false);
    }

    // Wait for decision
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        // Timeout - remove waiter
        const waiters = state.waiters.get(category);
        if (waiters) {
          const index = waiters.findIndex((w) => w.timeout === timer);
          if (index !== -1) {
            waiters.splice(index, 1);
          }
        }
        resolve(false);
      }, timeout);

      if (!state.waiters.has(category)) {
        state.waiters.set(category, []);
      }

      state.waiters.get(category)?.push({ resolve, timeout: timer });
    });
  }

  /**
   * Revoke ALL consent (nuclear opt-out)
   */
  function revoke(): void {
    // Deny all non-necessary categories
    const toRevoke = Object.keys(state.state).filter((cat) => cat !== 'necessary');

    for (const category of toRevoke) {
      state.state[category].status = 'denied';
      resolveWaiters(category, false);
    }

    // Clear consent storage
    if (instance.storage) {
      try {
        instance.storage.remove(state.config.storageKey, { backend: state.config.storageBackend });
      } catch (error) {
        console.error('[Consent] Failed to clear consent storage:', error);
      }
    }

    // Emit event
    plugin.emit('consent:revoked', {
      categories: toRevoke,
    });

    plugin.emit('consent:updated', {
      state: Object.fromEntries(
        Object.entries(state.state).map(([cat, record]) => [cat, record.status])
      ),
    });
  }

  // Expose API
  plugin.expose({
    consent: {
      isGranted(category: ConsentCategory | string): boolean {
        const record = state.state[category];
        return record ? record.status === 'granted' : false;
      },

      isDenied(category: ConsentCategory | string): boolean {
        const record = state.state[category];
        return record ? record.status === 'denied' : false;
      },

      isPending(category: ConsentCategory | string): boolean {
        const record = state.state[category];
        return record ? record.status === 'pending' : true;
      },

      grant,
      deny,
      waitForConsent,

      getState(): ConsentState {
        return Object.fromEntries(
          Object.entries(state.state).map(([cat, record]) => [cat, record.status])
        );
      },

      getMetadata(category: ConsentCategory | string): ConsentMetadata | null {
        const record = state.state[category];
        return record?.metadata || null;
      },

      isCurrentVersion(category: ConsentCategory | string, version: string): boolean {
        const record = state.state[category];
        return record?.metadata?.policyVersion === version;
      },

      revoke,
    } satisfies ConsentPlugin,
  });

  // Initialize on SDK ready
  instance.on('sdk:ready', () => {
    // Emit inferred consent event if consent was loaded from cookie
    emitInferredConsent();

    // Detect and integrate with consent platforms
    detectPlatform();
  });

  /**
   * Detect consent platform (OneTrust, Cookiebot, Usercentrics)
   */
  function detectPlatform(): void {
    if (typeof window === 'undefined') return;

    // Manual platform specified
    if (state.config.platform) {
      initPlatform(state.config.platform);
      return;
    }

    // Auto-detect
    if (typeof (window as any).OneTrust !== 'undefined') {
      plugin.emit('consent:platform-detected', { platform: 'onetrust' });
      initPlatform('onetrust');
    } else if (typeof (window as any).Cookiebot !== 'undefined') {
      plugin.emit('consent:platform-detected', { platform: 'cookiebot' });
      initPlatform('cookiebot');
    } else if (typeof (window as any).UC_UI !== 'undefined') {
      plugin.emit('consent:platform-detected', { platform: 'usercentrics' });
      initPlatform('usercentrics');
    }
  }

  /**
   * Initialize platform adapter
   */
  function initPlatform(platform: string): void {
    if (platform === 'onetrust') {
      initOneTrust();
    } else if (platform === 'cookiebot') {
      initCookiebot();
    } else if (platform === 'usercentrics') {
      initUsercentrics();
    }
  }

  /**
   * OneTrust adapter
   */
  function initOneTrust(): void {
    if (typeof window === 'undefined') return;

    const OneTrust = (window as any).OneTrust;
    if (!OneTrust) {
      console.warn('[Consent] OneTrust detected but not available');
      return;
    }

    // Default category mapping
    const categoryMap = state.config.platformConfig?.onetrust?.categoryMap || {
      C0001: 'necessary',
      C0002: 'functional',
      C0003: 'analytics',
      C0004: 'marketing',
      C0005: 'social',
    };

    // Sync initial state
    try {
      const activeGroups = OneTrust.GetDomainData?.()?.Groups || [];
      for (const group of activeGroups) {
        const category = categoryMap[group.CustomGroupId];
        if (category) {
          if (group.Status === 'active') {
            grant(category, { method: 'banner', policyVersion: state.config.policyVersion });
          } else {
            deny(category, { method: 'banner', policyVersion: state.config.policyVersion });
          }
        }
      }
    } catch (error) {
      console.error('[Consent] Failed to sync OneTrust state:', error);
    }

    // Listen for changes
    try {
      OneTrust.OnConsentChanged?.((event: any) => {
        const categories = event.detail || [];
        for (const [groupId, category] of Object.entries(categoryMap)) {
          if (categories.includes(groupId)) {
            grant(category, { method: 'banner' });
          } else {
            deny(category, { method: 'banner' });
          }
        }
      });
    } catch (error) {
      console.error('[Consent] Failed to listen to OneTrust changes:', error);
    }
  }

  /**
   * Cookiebot adapter
   */
  function initCookiebot(): void {
    if (typeof window === 'undefined') return;

    const Cookiebot = (window as any).Cookiebot;
    if (!Cookiebot) {
      console.warn('[Consent] Cookiebot detected but not available');
      return;
    }

    // Default category mapping
    const categoryMap = state.config.platformConfig?.cookiebot?.categoryMap || {
      necessary: 'necessary',
      preferences: 'functional',
      statistics: 'analytics',
      marketing: 'marketing',
    };

    // Sync initial state
    try {
      for (const [cbCategory, sdkCategory] of Object.entries(categoryMap)) {
        if (Cookiebot.consent[cbCategory]) {
          grant(sdkCategory, { method: 'banner' });
        } else {
          deny(sdkCategory, { method: 'banner' });
        }
      }
    } catch (error) {
      console.error('[Consent] Failed to sync Cookiebot state:', error);
    }

    // Listen for changes
    try {
      window.addEventListener('CookiebotOnConsentReady', () => {
        for (const [cbCategory, sdkCategory] of Object.entries(categoryMap)) {
          if (Cookiebot.consent[cbCategory]) {
            grant(sdkCategory, { method: 'banner' });
          } else {
            deny(sdkCategory, { method: 'banner' });
          }
        }
      });
    } catch (error) {
      console.error('[Consent] Failed to listen to Cookiebot changes:', error);
    }
  }

  /**
   * Usercentrics adapter
   */
  function initUsercentrics(): void {
    if (typeof window === 'undefined') return;

    const UC_UI = (window as any).UC_UI;
    if (!UC_UI) {
      console.warn('[Consent] Usercentrics detected but not available');
      return;
    }

    // Usercentrics uses service IDs, which are customer-specific
    // For now, just listen to events
    try {
      window.addEventListener('UC_UI_INITIALIZED', () => {
        // Sync state (would need service ID mapping)
        console.info('[Consent] Usercentrics initialized');
      });

      window.addEventListener('UC_UI_CMP_EVENT', (event: any) => {
        // Handle consent changes
        console.info('[Consent] Usercentrics consent changed:', event);
      });
    } catch (error) {
      console.error('[Consent] Failed to integrate with Usercentrics:', error);
    }
  }
}
