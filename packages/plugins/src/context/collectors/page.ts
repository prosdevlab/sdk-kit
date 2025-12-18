import type { StoragePlugin } from '../../storage/storage';
import { stripProtocol } from '../util/stripProtocol';

export interface PageContext {
  url: string;
  path: string;
  query: Record<string, string>;
  utmParams: Record<string, string>;
  hash: string;
  referrer: string;
  sessionReferrer?: string;
  isSessionStart: boolean;
  title: string;
}

export interface PageCollectorConfig {
  captureAllQueryParams?: boolean;
  queryParamsAllowList?: string[];
  sessionCookieName?: string;
  sessionDuration?: number;
}

/**
 * Collect page context
 */
export function collectPage(config: PageCollectorConfig, storage?: StoragePlugin): PageContext {
  // Safe defaults for non-browser environments
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      url: '',
      path: '',
      query: {},
      utmParams: {},
      hash: '',
      referrer: '',
      isSessionStart: true,
      title: '',
    };
  }

  const url = window.location.href;
  const path = window.location.pathname;
  const hash = window.location.hash;
  const title = document.title;

  // Parse query params (privacy-first)
  const searchParams = new URL(url).searchParams;
  const allParams: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    allParams[key] = value;
  });

  // Always capture UTM params
  const utmParams = Object.fromEntries(
    Object.entries(allParams).filter(([key]) => key.startsWith('utm_'))
  );

  let query = { ...utmParams };

  // Add allow-listed params
  if (config.queryParamsAllowList?.length) {
    const allowed = Object.fromEntries(
      Object.entries(allParams).filter(([key]) => config.queryParamsAllowList?.includes(key))
    );
    query = { ...query, ...allowed };
  }

  // Or capture all (opt-in)
  if (config.captureAllQueryParams) {
    query = allParams;
  }

  // Collect referrer (external only)
  const { referrer, sessionReferrer, isSessionStart } = collectReferrer(config, storage);

  return {
    url,
    path,
    query,
    utmParams,
    hash,
    referrer,
    sessionReferrer,
    isSessionStart,
    title,
  };
}

/**
 * Collect referrer:
 * - External referrers only
 * - Stripped protocol
 * - Session referrer tracking
 */
function collectReferrer(
  config: PageCollectorConfig,
  storage?: StoragePlugin
): {
  referrer: string;
  sessionReferrer?: string;
  isSessionStart: boolean;
} {
  const referrer = document.referrer;
  const currentHost = window.location.host;

  // Detect session
  const isSessionStart = detectSession(config, storage);

  let externalReferrer = '';

  if (referrer) {
    // Extract referrer host
    const referrerHost = /\/\/([^/]+)/.exec(referrer)?.[1];

    // Only capture if external
    if (referrerHost && !referrerHost.includes(currentHost)) {
      externalReferrer = stripProtocol(referrer);
    }
  }

  return {
    referrer: externalReferrer,
    sessionReferrer: isSessionStart ? externalReferrer : undefined,
    isSessionStart,
  };
}

/**
 * Detect if this is a new session (cookie-based)
 */
function detectSession(config: PageCollectorConfig, storage?: StoragePlugin): boolean {
  if (!storage) {
    // No storage plugin available - treat as new session
    return true;
  }

  const cookieName = config.sessionCookieName || '_sdk_session';
  const duration = config.sessionDuration || 1800; // 30 minutes

  const existing = storage.get(cookieName, { backend: 'cookie' });
  const isNewSession = !existing;

  // Set/refresh session cookie
  storage.set(cookieName, '1', {
    backend: 'cookie',
    ttl: duration,
  });

  return isNewSession;
}
