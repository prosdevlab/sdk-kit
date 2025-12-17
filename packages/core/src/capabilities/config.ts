/**
 * Configuration management with dot-notation paths
 * TODO: Implement full config per specs/phase-1-core-sdk/plan.md
 */

export class Config {
  private data: Record<string, any> = {};

  constructor(initialConfig: Record<string, any> = {}) {
    this.data = { ...initialConfig };
  }

  defaults(config: Record<string, any>): void {
    // Simple shallow merge for now
    // TODO: Implement deep merge with underwrite pattern
    this.data = { ...config, ...this.data };
  }

  get<T = any>(path: string): T {
    // Simple dot-notation getter
    const keys = path.split('.');
    let current: any = this.data;

    for (const key of keys) {
      if (current == null) {
        return undefined as T;
      }
      current = current[key];
    }

    return current as T;
  }

  set(path: string, value: any): void {
    // Simple dot-notation setter
    const keys = path.split('.');
    const lastKey = keys.pop()!;
    let current: any = this.data;

    for (const key of keys) {
      if (current[key] == null) {
        current[key] = {};
      }
      current = current[key];
    }

    current[lastKey] = value;
  }

  getAll(): Record<string, any> {
    return { ...this.data };
  }
}
