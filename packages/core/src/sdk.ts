/**
 * Main SDK class
 * TODO: Implement full SDK per specs/phase-1-core-sdk/plan.md
 */

import { Config } from './capabilities/config';
import { Emitter } from './capabilities/emitter';
import type { PluginFunction, SDKConfig } from './types';

export class SDK {
  private emitter: Emitter;
  private config: Config;
  private plugins: Map<string, any> = new Map();
  private isInitialized = false;

  constructor(config: SDKConfig = {}) {
    this.emitter = new Emitter();
    this.config = new Config(config);
  }

  use(pluginFn: PluginFunction): this {
    // TODO: Implement capability injection
    // For now, just store the plugin
    const pluginName = `plugin-${this.plugins.size}`;
    this.plugins.set(pluginName, pluginFn);
    return this;
  }

  async init(): Promise<void> {
    if (this.isInitialized) {
      console.warn('SDK already initialized');
      return;
    }

    this.isInitialized = true;
    this.emitter.emit('sdk:ready');
  }

  async destroy(): Promise<void> {
    this.plugins.clear();
    this.emitter.removeAllListeners();
    this.isInitialized = false;
  }

  get<T = any>(path: string): T {
    return this.config.get(path);
  }

  on(event: string, handler: (...args: any[]) => void): () => void {
    return this.emitter.on(event, handler);
  }

  emit(event: string, ...args: any[]): void {
    this.emitter.emit(event, ...args);
  }
}
