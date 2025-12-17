/**
 * Event Emitter with wildcard support
 * TODO: Implement full emitter per specs/phase-1-core-sdk/plan.md
 */

export class Emitter {
  private listeners: Map<string, Set<Function>> = new Map();

  on(event: string, handler: (...args: any[]) => void): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);

    // Return unsubscribe function
    return () => this.off(event, handler);
  }

  off(event: string, handler: (...args: any[]) => void): void {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.delete(handler);
    }
  }

  emit(event: string, ...args: any[]): void {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(...args);
        } catch (err) {
          console.error('Error in event handler:', err);
        }
      });
    }
  }

  removeAllListeners(): void {
    this.listeners.clear();
  }
}
