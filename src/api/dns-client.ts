import type { DnsError } from '../types/dns.js';

interface DnsClientConfig {
  token: string;
  baseUrl: string;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  params?: Record<string, string>;
}

export class DnsClient {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly timeout = 30_000;

  constructor(config: DnsClientConfig) {
    this.baseUrl = config.baseUrl;
    this.token = config.token;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = 'GET', body, params } = options;
    let url = `${this.baseUrl}${path}`;

    if (params) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }

    const headers: Record<string, string> = {
      'Auth-API-Token': this.token,
      Accept: 'application/json',
    };

    let requestBody: string | undefined;
    if (body) {
      headers['Content-Type'] = 'application/json';
      requestBody = JSON.stringify(body);
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      try {
        const response = await fetch(url, {
          method,
          headers,
          body: requestBody,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.status === 429) {
          const delay = Math.pow(2, attempt) * 1000;
          console.error(
            `[DNS:429] Rate limited. Retrying in ${delay}ms (attempt ${attempt + 1}/3)`
          );
          await sleep(delay);
          continue;
        }

        if (!response.ok) {
          const errorBody = (await response
            .json()
            .catch(() => null)) as DnsError | null;
          const message =
            errorBody?.error?.message ?? response.statusText;
          throw new DnsApiError(response.status, message, path);
        }

        if (
          response.status === 204 ||
          response.headers.get('content-length') === '0'
        ) {
          return {} as T;
        }

        return (await response.json()) as T;
      } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof DnsApiError) {
          throw error;
        }

        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new DnsApiError(
            0,
            `Request timed out after ${this.timeout}ms`,
            path
          );
        }

        lastError = error as Error;
        if (attempt < 2) {
          const delay = Math.pow(2, attempt) * 1000;
          console.error(
            `[DNS] Network error. Retrying in ${delay}ms (attempt ${attempt + 1}/3): ${lastError.message}`
          );
          await sleep(delay);
        }
      }
    }

    throw new DnsApiError(
      0,
      `Request failed after 3 attempts: ${lastError?.message ?? 'Unknown error'}`,
      path
    );
  }

  /**
   * Fetch all pages of a paginated endpoint.
   * Caller provides the path; this method adds page/per_page params.
   */
  async requestAllPages<T>(
    path: string,
    params?: Record<string, string>,
    perPage = 100
  ): Promise<T[]> {
    const allItems: T[] = [];
    let page = 1;
    let lastPage = 1;

    do {
      const response = await this.request<{
        data: T[];
        meta: {
          pagination: { last_page: number };
        };
      }>(path, {
        params: {
          ...params,
          page: String(page),
          per_page: String(perPage),
        },
      });

      if (Array.isArray(response.data)) {
        allItems.push(...response.data);
      }

      lastPage = response.meta?.pagination?.last_page ?? page;
      page++;
    } while (page <= lastPage);

    return allItems;
  }
}

export class DnsApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly path: string
  ) {
    super(`[DNS:${status || 'NETWORK'}] ${message} (${path})`);
    this.name = 'DnsApiError';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
