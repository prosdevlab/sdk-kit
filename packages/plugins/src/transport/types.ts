/**
 * Transport types for HTTP request abstraction
 */

export type TransportMethod = 'fetch' | 'beacon' | 'pixel' | 'xhr';

export interface TransportRequest {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  data?: unknown;
  headers?: Record<string, string>;
  contentType?: 'application/json' | 'text/plain';
  transport?: TransportMethod;
  timeout?: number;
  retries?: number;
}

export interface TransportResponse {
  ok: boolean;
  status: number;
  data?: unknown;
  error?: Error;
}

/**
 * Base interface for all transport implementations
 */
export interface Transport {
  name: TransportMethod;
  send(request: TransportRequest): Promise<TransportResponse>;
  supports(): boolean;
}

/**
 * Transport plugin configuration
 */
export interface TransportConfig {
  defaultTransport?: TransportMethod;
  defaultTimeout?: number;
  defaultRetries?: number;
  beforeSend?: (request: TransportRequest) => TransportRequest | Promise<TransportRequest>;
  afterSend?: (response: TransportResponse) => void | Promise<void>;
}

/**
 * Transport plugin API
 */
export interface TransportPlugin {
  send(request: TransportRequest): Promise<TransportResponse>;
  configure(config: TransportConfig): void;
}
