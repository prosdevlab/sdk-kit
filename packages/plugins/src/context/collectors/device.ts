export interface DeviceContext {
  type: 'mobile' | 'desktop' | 'unknown';
  userAgent: string;
}

/**
 * Detect device type (simple mobile detection)
 */
export function collectDevice(): DeviceContext {
  if (typeof navigator === 'undefined') {
    return {
      type: 'unknown',
      userAgent: '',
    };
  }

  const ua = navigator.userAgent;

  return {
    type: isMobile(ua) ? 'mobile' : 'desktop',
    userAgent: ua,
  };
}

/**
 * Simple mobile detection
 * Good enough for 95% of cases
 */
function isMobile(ua: string): boolean {
  return /(android|iphone|ipad|mobile|tablet)/i.test(ua);
}
