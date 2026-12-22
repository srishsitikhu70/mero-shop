import type { Role } from '../generated/prisma/enums.js';
import type { Permission } from '../rbac/rbac.constants.js';

export interface AuthenticatedUser {
  sub: number;
  email: string;
  role: Role;
  name: string | null;
}

export interface SanitizedUser {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  ImageUrl?: string | null;
  role: Role;
  permissions?: Permission[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthTokensResponse {
  user: SanitizedUser;
  accessToken: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  name?: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface CreateUserDto {
  email: string;
  password: string;
  name?: string;
  role?: Role;
}

export interface UpdateUserStatusDto {
  isActive: boolean;
}
