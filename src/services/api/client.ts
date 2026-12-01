import { apiConfig, assertServerConfigured } from '@/services/api/config';

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; accessToken?: string };

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly payload?: unknown) { super(message); }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  assertServerConfigured();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), apiConfig.timeoutMs);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.accessToken) headers.set('Authorization', `Bearer ${options.accessToken}`);

  try {
    const response = await fetch(`${apiConfig.baseUrl}/${path.replace(/^\/+/, '')}`, {
      ...options, headers, signal: controller.signal, body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const contentType = response.headers.get('content-type') ?? '';
    const payload: unknown = contentType.includes('application/json') ? await response.json() : await response.text();
    if (!response.ok) throw new ApiError(getErrorMessage(payload, response.status), response.status, payload);
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') throw new ApiError('Request timed out.', 408);
    throw new ApiError(error instanceof Error ? error.message : 'Network request failed.', 0);
  } finally { clearTimeout(timer); }
}

function getErrorMessage(payload: unknown, status: number) {
  if (payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string') return payload.message;
  return `Request failed with status ${status}.`;
}
