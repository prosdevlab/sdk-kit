/**
 * Type definitions for SDK Kit
 * TODO: Implement full types per specs/phase-1-core-sdk/plan.md
 */

// Plugin capability interfaces
export interface Namespaced {
  ns(namespace: string): void;
}

export interface Emitter {
  on(event: string, handler: (...args: any[]) => void): () => void;
  off(event: string, handler: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
}

export interface Defaulter {
  defaults(config: Record<string, any>): void;
}

export interface Exposer {
  expose(api: Record<string, any>): void;
}

export interface Requirer {
  mustEnable(): void;
}

// Plugin interface - intersection of all capabilities
export interface Plugin extends Namespaced, Emitter, Defaulter, Exposer, Requirer {}

// Plugin function type
export type PluginFunction = (plugin: Plugin, instance: any, config: any) => void;

// SDK configuration
export interface SDKConfig {
  name?: string;
  [key: string]: any;
}
