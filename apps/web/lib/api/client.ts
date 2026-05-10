import type { ApiErrorPayload } from './types';

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly payload?: ApiErrorPayload,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

type QueryValue = string | number | boolean | null | undefined;

export function buildQueryString(
  params?: object,
): string {
  if (!params) {
    return '';
  }

  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(params as Record<string, QueryValue>)) {
    if (value === undefined || value === null || value === '') {
      continue;
    }

    searchParams.set(key, String(value));
  }

  const query = searchParams.toString();
  return query ? `?${query}` : '';
}

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    cache: 'no-store',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json()) as
    | { success: true; data: T }
    | { success: false; error: ApiErrorPayload };

  if (!response.ok || !payload.success) {
    throw new ApiClientError(
      payload.success ? 'Unknown API error' : payload.error.message,
      response.status,
      payload.success ? undefined : payload.error,
    );
  }

  return payload.data;
}

export const apiClient = {
  get<T>(path: string, params?: object) {
    return request<T>(`${path}${buildQueryString(params)}`);
  },
  post<T>(path: string, body?: unknown) {
    return request<T>(path, {
      method: 'POST',
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  },
  patch<T>(path: string, body: unknown) {
    return request<T>(path, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  },
  delete<T>(path: string) {
    return request<T>(path, { method: 'DELETE' });
  },
};
