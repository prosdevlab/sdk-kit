import { beforeEach, describe, expect, it } from 'vitest';
import { MemoryBackend } from './memory';

describe('MemoryBackend', () => {
  let backend: MemoryBackend;

  beforeEach(() => {
    backend = new MemoryBackend();
  });

  describe('isSupported', () => {
    it('should always be supported', () => {
      expect(backend.isSupported()).toBe(true);
    });
  });

  describe('get', () => {
    it('should return null for non-existent keys', () => {
      expect(backend.get('nonexistent')).toBeNull();
    });

    it('should return stored value', () => {
      backend.set('key', 'value');
      expect(backend.get('key')).toBe('value');
    });
  });

  describe('set', () => {
    it('should store a value', () => {
      backend.set('key', 'value');
      expect(backend.get('key')).toBe('value');
    });

    it('should overwrite existing value', () => {
      backend.set('key', 'value1');
      backend.set('key', 'value2');
      expect(backend.get('key')).toBe('value2');
    });

    it('should ignore options parameter', () => {
      backend.set('key', 'value', { domain: 'example.com' });
      expect(backend.get('key')).toBe('value');
    });

    it('should store multiple keys independently', () => {
      backend.set('key1', 'value1');
      backend.set('key2', 'value2');
      expect(backend.get('key1')).toBe('value1');
      expect(backend.get('key2')).toBe('value2');
    });
  });

  describe('remove', () => {
    it('should remove a key', () => {
      backend.set('key', 'value');
      backend.remove('key');
      expect(backend.get('key')).toBeNull();
    });

    it('should not throw when removing non-existent key', () => {
      expect(() => backend.remove('nonexistent')).not.toThrow();
    });

    it('should only remove specified key', () => {
      backend.set('key1', 'value1');
      backend.set('key2', 'value2');
      backend.remove('key1');
      expect(backend.get('key1')).toBeNull();
      expect(backend.get('key2')).toBe('value2');
    });
  });

  describe('clear', () => {
    it('should clear all keys', () => {
      backend.set('key1', 'value1');
      backend.set('key2', 'value2');
      backend.clear();
      expect(backend.get('key1')).toBeNull();
      expect(backend.get('key2')).toBeNull();
    });

    it('should not throw when clearing empty storage', () => {
      expect(() => backend.clear()).not.toThrow();
    });
  });

  describe('integration', () => {
    it('should handle multiple operations in sequence', () => {
      backend.set('a', '1');
      backend.set('b', '2');
      expect(backend.get('a')).toBe('1');
      backend.remove('a');
      expect(backend.get('a')).toBeNull();
      expect(backend.get('b')).toBe('2');
      backend.clear();
      expect(backend.get('b')).toBeNull();
    });
  });
});
