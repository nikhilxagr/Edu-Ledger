/**
 * Centralized API Client for Student Spend Tracker
 * Prepares the frontend for Phase 3 REST API integration
 * without breaking existing Phase 1 demo/mock functionality.
 */

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

export interface ApiClientOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  details?: Array<{ field?: string; issue: string }>;
}

export class ApiError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: Array<{ field?: string; issue: string }>;

  constructor(status: number, errorResponse: ApiErrorResponse) {
    super(errorResponse.message || 'API Request Failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = errorResponse.code || 'API_ERROR';
    this.details = errorResponse.details;
  }
}

export async function request<T = unknown>(
  endpoint: string,
  options: ApiClientOptions = {}
): Promise<T> {
  const { params, headers, ...restOptions } = options;

  let url = `${API_BASE_URL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;

  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
  }

  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...headers,
    },
    ...restOptions,
  });

  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  const body = isJson ? await response.json() : null;

  if (!response.ok) {
    const errorData: ApiErrorResponse = body?.error || {
      code: `HTTP_${response.status}`,
      message: response.statusText || 'An error occurred during the request',
    };
    throw new ApiError(response.status, errorData);
  }

  return body as T;
}

export const apiClient = {
  get: <T = unknown>(endpoint: string, options?: ApiClientOptions) =>
    request<T>(endpoint, { method: 'GET', ...options }),

  post: <T = unknown>(endpoint: string, data?: unknown, options?: ApiClientOptions) =>
    request<T>(endpoint, {
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
      ...options,
    }),

  put: <T = unknown>(endpoint: string, data?: unknown, options?: ApiClientOptions) =>
    request<T>(endpoint, {
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
      ...options,
    }),

  patch: <T = unknown>(endpoint: string, data?: unknown, options?: ApiClientOptions) =>
    request<T>(endpoint, {
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
      ...options,
    }),

  delete: <T = unknown>(endpoint: string, options?: ApiClientOptions) =>
    request<T>(endpoint, { method: 'DELETE', ...options }),

  download: async (endpoint: string, filename: string): Promise<void> => {
    const url = `${API_BASE_URL.replace(/\/$/, '')}/${endpoint.replace(/^\//, '')}`;
    const response = await fetch(url, {
      credentials: 'include',
    });
    if (!response.ok) {
      throw new Error(`Failed to download file (HTTP ${response.status})`);
    }
    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  },
};
