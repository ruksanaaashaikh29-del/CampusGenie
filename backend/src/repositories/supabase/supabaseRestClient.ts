import { AppError } from '../../utils/errors.js';

export type QueryParamValue = string | number | boolean | undefined;

export interface SupabaseRestClientOptions {
  url: string;
  serviceRoleKey: string;
  requestTimeoutMs?: number;
  fetchFn?: typeof fetch;
}

export interface SupabaseRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, QueryParamValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * Lightweight, strictly backend-only Supabase PostgREST + RPC client.
 *
 * Security guarantees:
 * - Service-role key is attached exclusively to server-side HTTP headers
 *   (`apikey` and `Authorization: Bearer ...`) and never included in errors.
 * - Query parameters are encoded via URLSearchParams to prevent injection.
 * - Requests enforce an explicit AbortController timeout.
 */
export class SupabaseRestClient {
  private readonly baseUrl: string;
  private readonly serviceRoleKey: string;
  private readonly requestTimeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(options: SupabaseRestClientOptions) {
    const normalizedUrl = options.url.trim().replace(/\/+$/, '');
    if (!normalizedUrl) {
      throw new AppError(
        500,
        'DATABASE_CONFIG_ERROR',
        'Supabase project URL is required',
      );
    }
    const normalizedKey = options.serviceRoleKey.trim();
    if (!normalizedKey) {
      throw new AppError(
        500,
        'DATABASE_CONFIG_ERROR',
        'Supabase service-role key is required',
      );
    }

    this.baseUrl = normalizedUrl;
    this.serviceRoleKey = normalizedKey;
    this.requestTimeoutMs = options.requestTimeoutMs ?? 10000;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  private buildUrl(
    path: string,
    query?: Record<string, QueryParamValue>,
  ): string {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${cleanPath}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  public async request<T>(options: SupabaseRequestOptions): Promise<T> {
    const method = options.method ?? 'GET';
    const url = this.buildUrl(options.path, options.query);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.requestTimeoutMs);

    try {
      const response = await this.fetchFn(url, {
        method,
        signal: controller.signal,
        headers: {
          apikey: this.serviceRoleKey,
          Authorization: `Bearer ${this.serviceRoleKey}`,
          Accept: 'application/json',
          ...(options.body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
          ...options.headers,
        },
        ...(options.body !== undefined
          ? { body: JSON.stringify(options.body) }
          : {}),
      });

      if (!response.ok) {
        let errorCode = 'DATABASE_ERROR';
        if (response.status === 404) {
          errorCode = 'NOT_FOUND';
        } else if (response.status === 409) {
          errorCode = 'CONFLICT';
        } else if (response.status === 401 || response.status === 403) {
          errorCode = 'DATABASE_AUTH_ERROR';
        }
        // Intentionally omit raw upstream body/headers to avoid leaking keys or SQL internals.
        throw new AppError(
          response.status >= 500 ? 502 : response.status,
          errorCode,
          `Supabase request failed with status ${response.status}`,
        );
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const text = await response.text();
      if (!text.trim()) {
        return undefined as T;
      }
      return JSON.parse(text) as T;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AppError(
          504,
          'DATABASE_TIMEOUT',
          'Supabase database request timed out',
        );
      }
      throw new AppError(
        502,
        'DATABASE_UNAVAILABLE',
        'Unable to reach Supabase database service',
      );
    } finally {
      clearTimeout(timer);
    }
  }

  public async select<T>(
    table: string,
    query?: Record<string, QueryParamValue>,
  ): Promise<T[]> {
    const result = await this.request<T[]>({
      method: 'GET',
      path: `/rest/v1/${encodeURIComponent(table)}`,
      query,
    });
    return Array.isArray(result) ? result : [];
  }

  public async insert<T>(
    table: string,
    rows: unknown,
    options?: { upsert?: boolean; onConflict?: string },
  ): Promise<T[]> {
    const preferParts = ['return=representation'];
    if (options?.upsert) {
      preferParts.push('resolution=merge-duplicates');
    }
    const result = await this.request<T[]>({
      method: 'POST',
      path: `/rest/v1/${encodeURIComponent(table)}`,
      query: options?.onConflict
        ? { on_conflict: options.onConflict }
        : undefined,
      body: rows,
      headers: {
        Prefer: preferParts.join(','),
      },
    });
    return Array.isArray(result) ? result : [];
  }

  public async update<T>(
    table: string,
    query: Record<string, QueryParamValue>,
    patch: Record<string, unknown>,
  ): Promise<T[]> {
    const result = await this.request<T[]>({
      method: 'PATCH',
      path: `/rest/v1/${encodeURIComponent(table)}`,
      query,
      body: patch,
      headers: {
        Prefer: 'return=representation',
      },
    });
    return Array.isArray(result) ? result : [];
  }

  public async delete<T>(
    table: string,
    query: Record<string, QueryParamValue>,
  ): Promise<T[]> {
    const result = await this.request<T[]>({
      method: 'DELETE',
      path: `/rest/v1/${encodeURIComponent(table)}`,
      query,
      headers: {
        Prefer: 'return=representation',
      },
    });
    return Array.isArray(result) ? result : [];
  }

  public async rpc<T>(
    fnName: string,
    params: Record<string, unknown>,
  ): Promise<T> {
    return this.request<T>({
      method: 'POST',
      path: `/rest/v1/rpc/${encodeURIComponent(fnName)}`,
      body: params,
    });
  }
}
