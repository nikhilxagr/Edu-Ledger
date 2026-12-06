/**
 * Centralized API Client for Student Spend Tracker
 * Supports local Vite proxy (/api) and production cross-origin Render backend (VITE_API_BASE_URL / VITE_API_URL).
 */

function normalizeApiBaseUrl(raw?: string): string {
  const val = (raw || '').trim().replace(/\/+$/, '');
  if (!val) return '/api';
  if (val.endsWith('/api') || val.endsWith('/api/v1')) return val;
  if (val.startsWith('http://') || val.startsWith('https://')) {
    return `${val}/api`;
  }
  return val;
}

export const API_BASE_URL: string = normalizeApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL
);

export const SOCKET_BASE_URL: string = (() => {
  const explicit = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');
  if (explicit) return explicit;
  if (API_BASE_URL.startsWith('http://') || API_BASE_URL.startsWith('https://')) {
    try {
      return new URL(API_BASE_URL).origin;
    } catch {
      return '/';
    }
  }
  return '/';
})();

const TOKEN_STORAGE_KEY = 'sst_auth_bearer';

export function getStoredAuthToken(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null | undefined): void {
  try {
    if (typeof window === 'undefined') return;
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export function clearStoredAuthToken(): void {
  setStoredAuthToken(null);
}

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

  const token = getStoredAuthToken();
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...authHeaders,
      ...headers,
    },
    ...restOptions,
  });

  if (response.status === 401 && token) {
    clearStoredAuthToken();
  }

  const contentType = response.headers.get('content-type');
  const isJson = contentType && contentType.includes('application/json');
  const body = isJson ? await response.json() : null;

  if (!response.ok) {
    const fallbackMessage =
      response.status === 500 && !isJson
        ? 'Backend API is unreachable (HTTP 500). Start the backend server or verify your deployment.'
        : response.statusText || 'An error occurred during the request';
    const errorData: ApiErrorResponse = body?.error || {
      code: `HTTP_${response.status}`,
      message: fallbackMessage,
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
    const token = getStoredAuthToken();
    const response = await fetch(url, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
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
