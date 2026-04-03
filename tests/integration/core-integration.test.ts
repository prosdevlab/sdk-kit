/**
 * Core SDK Integration Tests
 *
 * These tests verify that the SDK core components work correctly together
 * in real-world scenarios, testing the integration between:
 * - SDK initialization
 * - Plugin registration and lifecycle
 * - Configuration management
 * - Event system
 */

import type { PluginFunction } from '@prosdevlab/sdk-kit';
import { SDK } from '@prosdevlab/sdk-kit';
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('Core SDK Integration', () => {
  let sdk: SDK;

  beforeEach(() => {
    sdk = new SDK();
  });

  describe('Multiple Plugin Integration', () => {
    it('should allow multiple plugins to coexist', () => {
      const plugin1: PluginFunction = (plugin) => {
        plugin.ns('plugin1');
        plugin.expose({
          method1() {
            return 'plugin1';
          },
        });
      };

      const plugin2: PluginFunction = (plugin) => {
        plugin.ns('plugin2');
        plugin.expose({
          method2() {
            return 'plugin2';
          },
        });
      };

      sdk.use(plugin1);
      sdk.use(plugin2);
      sdk.init();

      expect(sdk.method1()).toBe('plugin1');
      expect(sdk.method2()).toBe('plugin2');
    });

    it('should maintain config isolation between plugins', () => {
      const plugin1: PluginFunction = (plugin, instance, config) => {
        plugin.ns('plugin1');
        plugin.defaults({ plugin1: { value: 'default1' } });
        plugin.expose({
          getValue1() {
            return config.get('plugin1.value');
          },
        });
      };

      const plugin2: PluginFunction = (plugin, instance, config) => {
        plugin.ns('plugin2');
        plugin.defaults({ plugin2: { value: 'default2' } });
        plugin.expose({
          getValue2() {
            return config.get('plugin2.value');
          },
        });
      };

      sdk = new SDK({
        plugin1: { value: 'custom1' },
      });
      sdk.use(plugin1);
      sdk.use(plugin2);
      sdk.init();

      expect(sdk.getValue1()).toBe('custom1');
      expect(sdk.getValue2()).toBe('default2');
    });

    it('should allow plugins to communicate via events', () => {
      const messages: string[] = [];

      const emitterPlugin: PluginFunction = (plugin) => {
        plugin.ns('emitter');
        plugin.expose({
          sendMessage(msg: string) {
            plugin.emit('message:sent', msg);
          },
        });
      };

      const listenerPlugin: PluginFunction = (plugin, instance) => {
        plugin.ns('listener');
        instance.on('message:sent', (msg: string) => {
          messages.push(msg);
        });
      };

      sdk.use(emitterPlugin);
      sdk.use(listenerPlugin);
      sdk.init();

      sdk.sendMessage('Hello');
      sdk.sendMessage('World');

      expect(messages).toEqual(['Hello', 'World']);
    });
  });

  describe('Plugin Lifecycle Integration', () => {
    it('should emit lifecycle events in correct order', () => {
      const events: string[] = [];

      const lifecyclePlugin: PluginFunction = (plugin, instance) => {
        plugin.ns('lifecycle');

        instance.on('sdk:ready', () => {
          events.push('ready');
        });

        instance.on('sdk:destroy', () => {
          events.push('destroy');
        });
      };

      sdk.use(lifecyclePlugin);
      sdk.init();

      expect(events).toEqual(['ready']);

      sdk.destroy();

      expect(events).toEqual(['ready', 'destroy']);
    });

    it('should initialize plugins before emitting ready', () => {
      let pluginInitialized = false;
      let readyFired = false;

      const plugin: PluginFunction = (p, instance) => {
        p.ns('test');
        pluginInitialized = true;

        instance.on('sdk:ready', () => {
          readyFired = true;
          expect(pluginInitialized).toBe(true);
        });
      };

      sdk.use(plugin);
      sdk.init();

      expect(pluginInitialized).toBe(true);
      expect(readyFired).toBe(true);
    });

    it('should prevent re-initialization', () => {
      const readyCount = vi.fn();

      const plugin: PluginFunction = (p, instance) => {
        p.ns('test');
        instance.on('sdk:ready', readyCount);
      };

      sdk.use(plugin);
      sdk.init();
      sdk.init(); // Should not trigger ready again

      expect(readyCount).toHaveBeenCalledTimes(1);
    });
  });

  describe('Configuration Integration', () => {
    it('should handle deep config merging across plugins', () => {
      const plugin: PluginFunction = (plugin, instance, config) => {
        plugin.ns('test');
        plugin.defaults({
          deep: {
            nested: {
              default: 'value',
              another: 'default',
            },
          },
        });
        plugin.expose({
          getConfig() {
            return config.getAll();
          },
        });
      };

      sdk = new SDK({
        deep: {
          nested: {
            default: 'overridden',
          },
        },
      });

      sdk.use(plugin);
      sdk.init();

      const result = sdk.getConfig();

      expect(result.deep.nested.default).toBe('overridden');
      expect(result.deep.nested.another).toBe('default');
    });

    it('should support config updates through plugin APIs', () => {
      const plugin: PluginFunction = (plugin, instance, config) => {
        plugin.ns('test');
        plugin.defaults({ value: 'default' });
        plugin.expose({
          getValue() {
            return config.get('value');
          },
          setValue(val: string) {
            config.set('value', val);
          },
        });
      };

      sdk.use(plugin);
      sdk.init();

      expect(sdk.getValue()).toBe('default');

      sdk.setValue('updated');

      expect(sdk.getValue()).toBe('updated');
    });
  });

  describe('Event System Integration', () => {
    it('should support wildcard patterns across plugin boundaries', () => {
      const wildcardEvents: string[] = [];
      const specificEvents: string[] = [];

      const emitterPlugin: PluginFunction = (plugin) => {
        plugin.ns('emitter');
        plugin.expose({
          emitCustom(name: string) {
            plugin.emit(`custom:${name}`, name);
          },
        });
      };

      const listenerPlugin: PluginFunction = (plugin, instance) => {
        plugin.ns('listener');
        instance.on('custom:*', (name: string) => {
          wildcardEvents.push(name);
        });
        instance.on('custom:specific', (name: string) => {
          specificEvents.push(name);
        });
      };

      sdk.use(emitterPlugin);
      sdk.use(listenerPlugin);
      sdk.init();

      sdk.emitCustom('one');
      sdk.emitCustom('specific');
      sdk.emitCustom('two');

      expect(wildcardEvents).toEqual(['one', 'specific', 'two']);
      expect(specificEvents).toEqual(['specific']);
    });

    it('should handle event unsubscription correctly', () => {
      const events: string[] = [];

      const plugin: PluginFunction = (plugin, instance) => {
        plugin.ns('test');
        plugin.expose({
          emitEvent() {
            plugin.emit('test:event', 'data');
          },
        });
      };

      sdk.use(plugin);
      sdk.init();

      const unsubscribe = sdk.on('test:event', (data: string) => {
        events.push(data);
      });

      sdk.emitEvent();
      expect(events).toEqual(['data']);

      unsubscribe();

      sdk.emitEvent();
      expect(events).toEqual(['data']); // Should not add another
    });

    it('should support multiple handlers for same event', () => {
      const handler1 = vi.fn();
      const handler2 = vi.fn();

      const plugin: PluginFunction = (plugin) => {
        plugin.ns('test');
        plugin.expose({
          trigger() {
            plugin.emit('test:event');
          },
        });
      };

      sdk.use(plugin);
      sdk.init();

      sdk.on('test:event', handler1);
      sdk.on('test:event', handler2);

      sdk.trigger();

      expect(handler1).toHaveBeenCalledTimes(1);
      expect(handler2).toHaveBeenCalledTimes(1);
    });
  });

  describe('Real-World Scenarios', () => {
    it('should handle complex plugin interaction scenario', () => {
      // Simulate a tracking SDK with storage and validation plugins
      const results: Record<string, unknown> = {};

      const storagePlugin: PluginFunction = (plugin) => {
        plugin.ns('storage');
        const storage: Record<string, unknown> = {};

        plugin.expose({
          save(key: string, value: unknown) {
            storage[key] = value;
            plugin.emit('storage:saved', { key, value });
          },
          get(key: string) {
            return storage[key];
          },
        });
      };

      const validatorPlugin: PluginFunction = (plugin, instance) => {
        plugin.ns('validator');

        instance.on('storage:saved', (data: { key: string; value: unknown }) => {
          if (data.value !== null && data.value !== undefined) {
            plugin.emit('validator:valid', data);
          } else {
            plugin.emit('validator:invalid', data);
          }
        });
      };

      const analyticsPlugin: PluginFunction = (plugin, instance) => {
        plugin.ns('analytics');

        instance.on('validator:valid', (data: { key: string; value: unknown }) => {
          results.tracked = data;
        });

        instance.on('validator:invalid', (data: { key: string; value: unknown }) => {
          results.error = data;
        });
      };

      sdk.use(storagePlugin);
      sdk.use(validatorPlugin);
      sdk.use(analyticsPlugin);
      sdk.init();

      sdk.save('user', { id: 123 });
      expect(results.tracked).toEqual({ key: 'user', value: { id: 123 } });

      sdk.save('invalid', null);
      expect(results.error).toEqual({ key: 'invalid', value: null });
    });

    it('should handle error scenarios gracefully', () => {
      const errors: Error[] = [];

      const errorPlugin: PluginFunction = (plugin, instance) => {
        plugin.ns('error');

        plugin.expose({
          triggerError() {
            try {
              throw new Error('Test error');
            } catch (err) {
              plugin.emit('error:occurred', err);
            }
          },
        });

        instance.on('error:occurred', (err: Error) => {
          errors.push(err);
        });
      };

      sdk.use(errorPlugin);
      sdk.init();

      sdk.triggerError();

      expect(errors).toHaveLength(1);
      expect(errors[0].message).toBe('Test error');
    });
  });
});
