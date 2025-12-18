import { beforeEach, describe, expect, it } from 'vitest';
import { CookieBackend } from './cookie';

describe('CookieBackend', () => {
  let backend: CookieBackend;

  beforeEach(() => {
    backend = new CookieBackend();
  });

  describe('constructor', () => {
    it('should initialize with default options', () => {
      const backend = new CookieBackend();
      expect(backend).toBeDefined();
      expect(backend.isSupported).toBeDefined();
    });

    it('should accept custom default options', () => {
      const backend = new CookieBackend({ domain: 'example.com', secure: true, path: '/custom' });
      expect(backend).toBeDefined();
    });
  });

  describe('isSupported', () => {
    it('should return a boolean', () => {
      const result = backend.isSupported();
      expect(typeof result).toBe('boolean');
    });
  });

  describe('get', () => {
    it('should have get method', () => {
      expect(typeof backend.get).toBe('function');
    });

    it('should return null or string', () => {
      const result = backend.get('test');
      expect(result === null || typeof result === 'string').toBe(true);
    });
  });

  describe('set', () => {
    it('should have set method', () => {
      expect(typeof backend.set).toBe('function');
    });

    it('should not throw with basic set', () => {
      expect(() => backend.set('key', 'value')).not.toThrow();
    });

    it('should not throw with options', () => {
      expect(() => backend.set('key', 'value', { ttl: 3600 })).not.toThrow();
      expect(() => backend.set('key', 'value', { path: '/custom' })).not.toThrow();
      expect(() => backend.set('key', 'value', { domain: 'localhost' })).not.toThrow();
      expect(() => backend.set('key', 'value', { secure: true })).not.toThrow();
      expect(() => backend.set('key', 'value', { sameSite: 'strict' })).not.toThrow();
    });

    it('should handle special characters', () => {
      expect(() => backend.set('key with spaces', 'value')).not.toThrow();
      expect(() => backend.set('key', 'value with special @#$%')).not.toThrow();
    });

    it('should handle unicode', () => {
      expect(() => backend.set('key', '你好世界🌍')).not.toThrow();
    });

    it('should handle empty strings', () => {
      expect(() => backend.set('key', '')).not.toThrow();
    });

    it('should handle all sameSite values', () => {
      expect(() => backend.set('k1', 'v1', { sameSite: 'strict' })).not.toThrow();
      expect(() => backend.set('k2', 'v2', { sameSite: 'lax' })).not.toThrow();
      expect(() => backend.set('k3', 'v3', { sameSite: 'none' })).not.toThrow();
    });
  });

  describe('remove', () => {
    it('should have remove method', () => {
      expect(typeof backend.remove).toBe('function');
    });

    it('should not throw', () => {
      expect(() => backend.remove('key')).not.toThrow();
    });

    it('should handle special characters', () => {
      expect(() => backend.remove('key with spaces')).not.toThrow();
    });
  });

  describe('clear', () => {
    it('should have clear method', () => {
      expect(typeof backend.clear).toBe('function');
    });

    it('should not throw', () => {
      expect(() => backend.clear()).not.toThrow();
    });
  });

  describe('options handling', () => {
    it('should handle multiple options together', () => {
      expect(() => {
        backend.set('key', 'value', {
          ttl: 3600,
          path: '/app',
          domain: 'localhost',
          secure: true,
          sameSite: 'strict',
        });
      }).not.toThrow();
    });

    it('should work with custom default options', () => {
      const customBackend = new CookieBackend({ path: '/app', secure: true });
      expect(() => customBackend.set('key', 'value')).not.toThrow();
      expect(() => customBackend.remove('key')).not.toThrow();
    });
  });

  describe('API consistency', () => {
    it('should implement StorageBackend interface', () => {
      expect(backend.get).toBeDefined();
      expect(backend.set).toBeDefined();
      expect(backend.remove).toBeDefined();
      expect(backend.clear).toBeDefined();
      expect(backend.isSupported).toBeDefined();
    });

    it('should handle sequential operations', () => {
      expect(() => {
        backend.set('a', '1');
        backend.set('b', '2');
        backend.get('a');
        backend.remove('a');
        backend.clear();
      }).not.toThrow();
    });
  });
});
