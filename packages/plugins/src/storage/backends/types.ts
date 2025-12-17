/**
 * Storage Backend Interface
 *
 * All storage backends must implement this interface.
 */

export interface StorageBackendOptions {
  // Cookie-specific options
  domain?: string;
  path?: string;
  secure?: boolean;
  sameSite?: 'strict' | 'lax' | 'none';
  // TTL in seconds
  ttl?: number;
}

export interface StorageBackend {
  /**
   * Get a value from storage
   * @param key - Storage key
   * @returns The stored value or null if not found
   */
  get(key: string): string | null;

  /**
   * Set a value in storage
   * @param key - Storage key
   * @param value - Value to store (must be a string)
   * @param options - Backend-specific options
   */
  set(key: string, value: string, options?: StorageBackendOptions): void;

  /**
   * Remove a value from storage
   * @param key - Storage key
   */
  remove(key: string): void;

  /**
   * Clear all values from storage
   */
  clear(): void;

  /**
   * Check if this backend is supported in the current environment
   * @returns true if supported, false otherwise
   */
  isSupported(): boolean;
}
