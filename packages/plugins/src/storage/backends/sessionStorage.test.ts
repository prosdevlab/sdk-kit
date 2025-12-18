import { beforeEach, describe, expect, it } from 'vitest';
import { SessionStorageBackend } from './sessionStorage';

describe('SessionStorageBackend', () => {
  let backend: SessionStorageBackend;

  beforeEach(() => {
    backend = new SessionStorageBackend();
    sessionStorage.clear();
  });

  describe('isSupported', () => {
    it('should return true when sessionStorage is available', () => {
      expect(backend.isSupported()).toBe(true);
    });
  });

  describe('get', () => {
    it('should return null for non-existent keys', () => {
      expect(backend.get('nonexistent')).toBeNull();
    });

    it('should return stored value', () => {
      sessionStorage.setItem('key', 'value');
      expect(backend.get('key')).toBe('value');
    });

    it('should handle special characters', () => {
      backend.set('key@special', 'value#special');
      expect(backend.get('key@special')).toBe('value#special');
    });
  });

  describe('set', () => {
    it('should store a value', () => {
      backend.set('key', 'value');
      expect(sessionStorage.getItem('key')).toBe('value');
    });

    it('should overwrite existing value', () => {
      backend.set('key', 'value1');
      backend.set('key', 'value2');
      expect(sessionStorage.getItem('key')).toBe('value2');
    });

    it('should ignore options parameter', () => {
      backend.set('key', 'value', { domain: 'example.com' });
      expect(sessionStorage.getItem('key')).toBe('value');
    });

    it('should handle empty strings', () => {
      backend.set('key', '');
      expect(backend.get('key')).toBe('');
    });

    it('should handle unicode characters', () => {
      backend.set('key', '你好🌍');
      expect(backend.get('key')).toBe('你好🌍');
    });
  });

  describe('remove', () => {
    it('should remove a key', () => {
      sessionStorage.setItem('key', 'value');
      backend.remove('key');
      expect(sessionStorage.getItem('key')).toBeNull();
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
      sessionStorage.setItem('key1', 'value1');
      sessionStorage.setItem('key2', 'value2');
      backend.clear();
      expect(sessionStorage.getItem('key1')).toBeNull();
      expect(sessionStorage.getItem('key2')).toBeNull();
    });

    it('should not throw when clearing empty storage', () => {
      expect(() => backend.clear()).not.toThrow();
    });
  });

  describe('integration', () => {
    it('should handle multiple operations in sequence', () => {
      backend.set('a', '1');
      backend.set('b', '2');
      backend.set('c', '3');

      expect(backend.get('a')).toBe('1');
      expect(backend.get('b')).toBe('2');
      expect(backend.get('c')).toBe('3');

      backend.remove('b');
      expect(backend.get('b')).toBeNull();

      backend.clear();
      expect(backend.get('a')).toBeNull();
      expect(backend.get('c')).toBeNull();
    });

    it('should handle rapid set/get cycles', () => {
      for (let i = 0; i < 10; i++) {
        backend.set(`key${i}`, `value${i}`);
        expect(backend.get(`key${i}`)).toBe(`value${i}`);
      }
    });
  });
});
