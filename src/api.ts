import type { Dashboard, LoadInput, MapResponse, Movement, Pallet, Role, Shuttle, Summary, User } from './types';

declare const __API_BASE_URL__: string;
export const API_BASE_URL = __API_BASE_URL__;

const TOKEN_KEY = 'warehouse.token';

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable: session lasts until reload */
    }
  },
};

/** Error carrying the API's `detail` headline and any per-field messages. */
export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

async function request<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = tokenStore.get();
  if (token) headers.Authorization = `Token ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.();
    const fieldErrors: Record<string, string> = {};
    if (data && typeof data === 'object') {
      for (const [key, value] of Object.entries(data)) {
        if (key !== 'detail' && Array.isArray(value) && typeof value[0] === 'string') fieldErrors[key] = value[0];
      }
    }
    const message =
      (typeof data?.detail === 'string' && data.detail) ||
      (response.status === 403 ? 'You do not have permission to do that.' : `Request failed (${response.status}).`);
    throw new ApiError(response.status, message, fieldErrors);
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login/', { method: 'POST', body: { username, password } }),
  logout: () => request<void>('/api/auth/logout/', { method: 'POST' }),
  me: () => request<User>('/api/auth/me/'),

  map: () => request<MapResponse>('/api/locations/'),
  pallets: (q = '') => request<Pallet[]>(`/api/pallets/${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  load: (input: LoadInput) =>
    request<{ detail: string; pallet: Pallet; summary: Summary }>('/api/operations/load/', { method: 'POST', body: input }),
  unload: (location: string, pallet_number?: string) =>
    request<{ detail: string; movement: Movement; summary: Summary }>('/api/operations/unload/', {
      method: 'POST',
      body: { location, pallet_number },
    }),
  shuttle: () => request<Shuttle>('/api/shuttle/'),
  dashboard: () => request<Dashboard>('/api/dashboard/'),

  users: () => request<User[]>('/api/users/'),
  createUser: (username: string, password: string, role: Role) =>
    request<User>('/api/users/', { method: 'POST', body: { username, password, role } }),
  updateUser: (id: number, patch: { role?: Role; is_active?: boolean }) =>
    request<User>(`/api/users/${id}/`, { method: 'PATCH', body: patch }),
  setPassword: (id: number, password: string) =>
    request<void>(`/api/users/${id}/set-password/`, { method: 'POST', body: { password } }),
  deleteUser: (id: number) => request<void>(`/api/users/${id}/`, { method: 'DELETE' }),
};
