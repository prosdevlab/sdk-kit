import { detectCookies, detectLocalStorage, detectSessionStorage } from '../util/detectStorage';

export interface EnvironmentContext {
  userAgent: string;
  timezoneOffset: number;
  language: string;
  cookieEnabled: boolean;
  doNotTrack: boolean;
  hasLocalStorage: boolean;
  hasSessionStorage: boolean;
}

/**
 * Collect environment context
 */
export function collectEnvironment(): EnvironmentContext {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: 'unknown',
      timezoneOffset: 0,
      language: 'unknown',
      cookieEnabled: false,
      doNotTrack: false,
      hasLocalStorage: false,
      hasSessionStorage: false,
    };
  }

  return {
    // User agent string
    userAgent: navigator.userAgent,

    // Simple timezone offset
    timezoneOffset: getTimezoneOffset(),

    // Primary language
    language: getLanguage(),

    // Cookie detection
    cookieEnabled: detectCookies(),

    // Privacy signal
    doNotTrack: getDoNotTrack(),

    // Storage detection
    hasLocalStorage: detectLocalStorage(),
    hasSessionStorage: detectSessionStorage(),
  };
}

/**
 * Get timezone offset in hours
 * @returns Offset from UTC in hours (e.g., -8 for PST)
 */
function getTimezoneOffset(): number {
  return -new Date().getTimezoneOffset() / 60;
}

/**
 * Get primary language
 */
function getLanguage(): string {
  return navigator.language || 'unknown';
}

/**
 * Get Do Not Track preference
 * Note: doNotTrack is non-standard but widely supported
 */
function getDoNotTrack(): boolean {
  // doNotTrack exists on navigator in most browsers but isn't in TypeScript types
  const nav = navigator as { doNotTrack?: string };
  const win = window as { doNotTrack?: string };
  const dnt = nav.doNotTrack || win.doNotTrack;
  return dnt === '1' || dnt === 'yes';
}
