import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../generated/prisma/enums.js';
import { AuthService } from './auth.service.js';
import { hashPassword, hashSessionToken } from './crypto.util.js';

describe('AuthService', () => {
  let service: AuthService;
  let authRepository: {
    findUserByEmail: ReturnType<typeof vi.fn>;
    findUserById: ReturnType<typeof vi.fn>;
    createUser: ReturnType<typeof vi.fn>;
    listUsers: ReturnType<typeof vi.fn>;
    updateUser: ReturnType<typeof vi.fn>;
    deleteUser: ReturnType<typeof vi.fn>;
    countOtherActiveAdmins: ReturnType<typeof vi.fn>;
    countUsersByRole: ReturnType<typeof vi.fn>;
    createSession: ReturnType<typeof vi.fn>;
    deleteSessionByTokenHash: ReturnType<typeof vi.fn>;
    deleteSessionsByUserId: ReturnType<typeof vi.fn>;
  };

  const now = new Date('2026-12-14T00:00:00.000Z');

  beforeEach(() => {
    authRepository = {
      findUserByEmail: vi.fn(),
      findUserById: vi.fn(),
      createUser: vi.fn(),
      listUsers: vi.fn(),
      updateUser: vi.fn(),
      deleteUser: vi.fn(),
      countOtherActiveAdmins: vi.fn(),
      countUsersByRole: vi.fn(),
      createSession: vi.fn().mockResolvedValue({ id: 1 }),
      deleteSessionByTokenHash: vi.fn().mockResolvedValue({ count: 1 }),
      deleteSessionsByUserId: vi.fn().mockResolvedValue({ count: 1 }),
    };
    service = new AuthService(authRepository as never);
  });

  it('registers a customer with CUSTOMER role and creates a DB session', async () => {
    authRepository.findUserByEmail.mockResolvedValue(null);
    authRepository.createUser.mockResolvedValue({
      id: 1,
      email: 'alice@example.com',
      name: 'Alice',
      passwordHash: 'salt:hash',
      role: Role.CUSTOMER,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.registerCustomer({
      email: '  Alice@Example.com ',
      password: 'password123',
      name: 'Alice',
    });

    expect(authRepository.createUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'alice@example.com',
        role: Role.CUSTOMER,
      }),
    );
    expect(result.user.role).toBe(Role.CUSTOMER);
    expect(result.accessToken).toMatch(/^[a-f0-9]{64}$/);
    expect('passwordHash' in result.user).toBe(false);
    expect(authRepository.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        tokenHash: hashSessionToken(result.accessToken),
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('rejects duplicate email registration', async () => {
    authRepository.findUserByEmail.mockResolvedValue({ id: 1, email: 'alice@example.com' });

    await expect(
      service.registerCustomer({
        email: 'alice@example.com',
        password: 'password123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects weak passwords on registration', async () => {
    await expect(
      service.registerCustomer({
        email: 'alice@example.com',
        password: 'short',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('logs in an active user across roles and persists session hash in DB', async () => {
    const passwordHash = await hashPassword('staffpass123');
    authRepository.findUserByEmail.mockResolvedValue({
      id: 2,
      email: 'staff@example.com',
      name: 'Staff Member',
      passwordHash,
      role: Role.STAFF,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.login({
      email: 'staff@example.com',
      password: 'staffpass123',
    });

    expect(result.user.role).toBe(Role.STAFF);
    expect(result.accessToken).toMatch(/^[a-f0-9]{64}$/);
    expect(authRepository.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 2,
        tokenHash: hashSessionToken(result.accessToken),
        expiresAt: expect.any(Date),
      }),
    );
  });

  it('revokes the DB session on logout', async () => {
    await service.logout('abc123token');
    expect(authRepository.deleteSessionByTokenHash).toHaveBeenCalledWith(
      hashSessionToken('abc123token'),
    );
  });

  it('revokes all user sessions when deactivating a user', async () => {
    authRepository.findUserById.mockResolvedValue({
      id: 5,
      email: 'cust@example.com',
      name: 'Customer',
      role: Role.CUSTOMER,
      isActive: true,
    });
    authRepository.updateUser.mockResolvedValue({
      id: 5,
      email: 'cust@example.com',
      name: 'Customer',
      role: Role.CUSTOMER,
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });

    await service.updateUserStatus(5, false, 1);
    expect(authRepository.deleteSessionsByUserId).toHaveBeenCalledWith(5);
  });

  it('rejects login for deactivated users', async () => {
    const passwordHash = await hashPassword('staffpass123');
    authRepository.findUserByEmail.mockResolvedValue({
      id: 2,
      email: 'staff@example.com',
      name: 'Staff Member',
      passwordHash,
      role: Role.STAFF,
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      service.login({
        email: 'staff@example.com',
        password: 'staffpass123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('allows admin to create STAFF accounts', async () => {
    authRepository.findUserByEmail.mockResolvedValue(null);
    authRepository.createUser.mockResolvedValue({
      id: 4,
      email: 'newstaff@example.com',
      name: 'New Staff',
      passwordHash: 'salt:hash',
      role: Role.STAFF,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    const created = await service.createUserByAdmin({
      email: 'newstaff@example.com',
      password: 'password123',
      name: 'New Staff',
      role: Role.STAFF,
    });

    expect(created.role).toBe(Role.STAFF);
    expect('passwordHash' in created).toBe(false);
  });
});
