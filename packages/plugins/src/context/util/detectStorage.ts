/**
 * Detect if localStorage is available and functional
 * Handles privacy mode, quota exceeded, and disabled storage
 */
export function detectLocalStorage(): boolean {
  const key = '__test__';
  try {
    localStorage.setItem(key, key);
    localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Detect if sessionStorage is available and functional
 */
export function detectSessionStorage(): boolean {
  const key = '__test__';
  try {
    sessionStorage.setItem(key, key);
    sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * Detect if cookies are enabled
 */
export function detectCookies(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  return navigator.cookieEnabled;
}
