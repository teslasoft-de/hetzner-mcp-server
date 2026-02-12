import type { RobotError } from '../types/robot.js';

interface RobotClientConfig {
  user: string;
  password: string;
  baseUrl: string;
}

interface RequestOptions {
  method?: string;
  body?: Record<string, unknown>;
  params?: Record<string, string>;
}

export class RobotClient {
  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly requestQueue: Array<() => Promise<void>> = [];
  private activeRequests = 0;
  private readonly maxConcurrent = 1;
  private readonly timeout = 30_000;

  constructor(config: RobotClientConfig) {
    this.baseUrl = config.baseUrl;
    this.authHeader =
      'Basic ' +
      Buffer.from(`${config.user}:${config.password}`).toString('base64');
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.enqueue(() => this.doRequest<T>(path, options));
  }

  private async doRequest<T>(
    path: string,
    options: RequestOptions
  ): Promise<T> {
    const { method = 'GET', body, params } = options;
    let url = `${this.baseUrl}${path}`;

    if (params) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }

    const headers: Record<string, string> = {
      Authorization: this.authHeader,
      Accept: 'application/json',
    };

    let requestBody: string | undefined;
    if (body) {
      // Robot API uses form-encoded POST bodies
      const formData = new URLSearchParams();
      for (const [key, value] of Object.entries(body)) {
        if (value !== undefined && value !== null) {
          formData.append(key, String(value));
        }
      }
      requestBody = formData.toString();
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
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
          const retryAfter = response.headers.get('Retry-After');
          const delay = retryAfter
            ? parseInt(retryAfter, 10) * 1000
            : Math.pow(2, attempt) * 1000;
          console.error(
            `[Robot:429] Rate limited. Retrying in ${delay}ms (attempt ${attempt + 1}/3)`
          );
          await sleep(delay);
          continue;
        }

        if (!response.ok) {
          const errorBody = (await response
            .json()
            .catch(() => null)) as RobotError | null;
          const message = errorBody?.error?.message ?? response.statusText;
          const code = errorBody?.error?.code ?? 'UNKNOWN';
          throw new RobotApiError(response.status, code, message, path);
        }

        // Some endpoints return empty body (204)
        if (
          response.status === 204 ||
          response.headers.get('content-length') === '0'
        ) {
          return {} as T;
        }

        return (await response.json()) as T;
      } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof RobotApiError) {
          throw error;
        }

        if (error instanceof DOMException && error.name === 'AbortError') {
          throw new RobotApiError(
            0,
            'TIMEOUT',
            `Request timed out after ${this.timeout}ms`,
            path
          );
        }

        lastError = error as Error;
        if (attempt < 2) {
          const delay = Math.pow(2, attempt) * 1000;
          console.error(
            `[Robot] Network error. Retrying in ${delay}ms (attempt ${attempt + 1}/3): ${lastError.message}`
          );
          await sleep(delay);
        }
      }
    }

    throw new RobotApiError(
      0,
      'NETWORK',
      `Request failed after 3 attempts: ${lastError?.message ?? 'Unknown error'}`,
      path
    );
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const run = async () => {
        this.activeRequests++;
        try {
          resolve(await fn());
        } catch (e) {
          reject(e);
        } finally {
          this.activeRequests--;
          this.processQueue();
        }
      };

      if (this.activeRequests < this.maxConcurrent) {
        run();
      } else {
        this.requestQueue.push(run as () => Promise<void>);
      }
    });
  }

  private processQueue(): void {
    if (
      this.requestQueue.length > 0 &&
      this.activeRequests < this.maxConcurrent
    ) {
      const next = this.requestQueue.shift();
      next?.();
    }
  }
}

export class RobotApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly path: string
  ) {
    super(`[Robot:${status || code}] ${message} (${path})`);
    this.name = 'RobotApiError';
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
