export interface ScreenContext {
  width: number;
  height: number;
}

/**
 * Collect screen dimensions (simple width x height)
 */
export function collectScreen(): ScreenContext {
  if (typeof window === 'undefined' || !window.screen) {
    return { width: 0, height: 0 };
  }

  return {
    width: window.screen.width,
    height: window.screen.height,
  };
}
