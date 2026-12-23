import { api, API_URL } from '@/lib/api';

export { API_URL };

export type Role = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export interface AuthUser {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  role: Role;
  permissions?: string[];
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

export interface PermissionInfo {
  key: string;
  label: string;
  group: string;
  description: string;
}

export interface RoleInfo {
  name: Role;
  label: string;
  description: string;
  userCount: number;
  permissions?: string[];
}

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

export async function syncFrontendSessionCookie(role: Role): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
  } catch {
    // Non-fatal navigation hint cookie
  }
}

export async function clearFrontendSessionCookie(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await fetch('/api/session', { method: 'DELETE' });
  } catch {
    // Non-fatal navigation hint cookie
  }
}

export async function loginRequest(email: string, password: string): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
  await syncFrontendSessionCookie(data.user.role);
  return data;
}

export async function registerCustomerRequest(
  email: string,
  password: string,
  name?: string,
): Promise<AuthResponse> {
  const { data } = await api.post<AuthResponse>('/auth/register', { email, password, name });
  await syncFrontendSessionCookie(data.user.role);
  return data;
}

export async function logoutRequest(): Promise<void> {
  try {
    await api.post('/auth/logout');
  } finally {
    await clearFrontendSessionCookie();
  }
}

export async function fetchMe(): Promise<AuthUser> {
  const { data } = await api.get<AuthUser>('/auth/me');
  return data;
}

export async function listUsers(role?: Role): Promise<AuthUser[]> {
  const { data } = await api.get<AuthUser[]>('/auth/users', {
    params: role ? { role } : undefined,
  });
  return data;
}

export async function fetchRoles(): Promise<RoleInfo[]> {
  const { data } = await api.get<RoleInfo[]>('/auth/roles');
  return data;
}

export async function fetchPermissions(): Promise<PermissionInfo[]> {
  const { data } = await api.get<PermissionInfo[]>('/rbac/permissions');
  return data;
}

export async function fetchRbacRoles(): Promise<RoleInfo[]> {
  const { data } = await api.get<RoleInfo[]>('/rbac/roles');
  return data;
}

export async function updateRolePermissions(
  role: Role,
  permissions: string[],
): Promise<RoleInfo> {
  const { data } = await api.patch<RoleInfo>(`/rbac/roles/${role}/permissions`, {
    permissions,
  });
  return data;
}

export async function createStaffOrAdmin(payload: {
  email: string;
  password: string;
  name?: string;
  role: Role;
}): Promise<AuthUser> {
  const { data } = await api.post<AuthUser>('/auth/staff', payload);
  return data;
}

export async function updateUserStatus(userId: number, isActive: boolean): Promise<AuthUser> {
  const { data } = await api.patch<AuthUser>(`/auth/users/${userId}/status`, { isActive });
  return data;
}

export async function updateUserByAdmin(
  userId: number,
  payload: { name?: string; role?: Role; isActive?: boolean },
): Promise<AuthUser> {
  const { data } = await api.patch<AuthUser>(`/auth/users/${userId}`, payload);
  return data;
}

export async function deleteUserByAdmin(userId: number): Promise<{ deleted: true }> {
  const { data } = await api.delete<{ deleted: true }>(`/auth/users/${userId}`);
  return data;
}

export async function fetchUserProfile(): Promise<UserProfile> {
  const { data } = await api.get<UserProfile>('/users/me');
  return data;
}

export async function updateProfile(payload: { name?: string; phone?: string }): Promise<UserProfile> {
  const { data } = await api.patch<UserProfile>('/users/me', payload);
  return data;
}

export async function listAddresses(): Promise<Address[]> {
  const { data } = await api.get<Address[]>('/users/me/addresses');
  return data;
}

export async function createAddress(payload: {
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
  const { data } = await api.post<Address>('/users/me/addresses', payload);
  return data;
}

export async function setDefaultAddress(addressId: number): Promise<Address> {
  const { data } = await api.patch<Address>(`/users/me/addresses/${addressId}`, { isDefault: true });
  return data;
}

export async function deleteAddress(addressId: number): Promise<{ deleted: true }> {
  const { data } = await api.delete<{ deleted: true }>(`/users/me/addresses/${addressId}`);
  return data;
}
