export type Role = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  id: number;
  userId: number;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile extends AuthUser {
  addresses: Address[];
}

export interface AuthResponse {
  user: AuthUser;
  accessToken: string;
}

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const ACCESS_TOKEN_KEY = 'mero_shop_access_token';

export function getRoleHomePath(role: Role): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'STAFF':
      return '/staff';
    case 'CUSTOMER':
      return '/account';
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function saveToken(accessToken: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
}

export function clearToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) {
      return data.message.join(', ');
    }
    return data.message ?? `Request failed (${res.status})`;
  } catch {
    return `Request failed (${res.status})`;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const accessToken = getStoredToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_URL}${path}`, { ...init, headers });

  if (res.status === 401) {
    clearToken();
  }

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  return (await res.json()) as T;
}

export async function loginRequest(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  const data = (await res.json()) as AuthResponse;
  saveToken(data.accessToken);
  return data;
}

export async function registerCustomerRequest(
  email: string,
  password: string,
  name?: string,
): Promise<AuthResponse> {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  });

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }

  const data = (await res.json()) as AuthResponse;
  saveToken(data.accessToken);
  return data;
}

export async function logoutRequest(): Promise<void> {
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: 'POST',
    });
  } finally {
    clearToken();
  }
}

export function fetchMe(): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/me');
}

export function listUsers(role?: Role): Promise<AuthUser[]> {
  const query = role ? `?role=${role}` : '';
  return apiFetch<AuthUser[]>(`/auth/users${query}`);
}

export function createStaffOrAdmin(payload: {
  email: string;
  password: string;
  name?: string;
  role: Role;
}): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/staff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateUserStatus(userId: number, isActive: boolean): Promise<AuthUser> {
  return apiFetch<AuthUser>(`/auth/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ isActive }),
  });
}

export function fetchUserProfile(): Promise<UserProfile> {
  return apiFetch<UserProfile>('/users/me');
}

export function updateProfile(payload: { name?: string; phone?: string }): Promise<UserProfile> {
  return apiFetch<UserProfile>('/users/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function listAddresses(): Promise<Address[]> {
  return apiFetch<Address[]>('/users/me/addresses');
}

export function createAddress(payload: {
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
  isDefault?: boolean;
}): Promise<Address> {
  return apiFetch<Address>('/users/me/addresses', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function setDefaultAddress(addressId: number): Promise<Address> {
  return apiFetch<Address>(`/users/me/addresses/${addressId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isDefault: true }),
  });
}

export function deleteAddress(addressId: number): Promise<{ deleted: true }> {
  return apiFetch<{ deleted: true }>(`/users/me/addresses/${addressId}`, {
    method: 'DELETE',
  });
}
