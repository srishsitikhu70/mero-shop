import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Role } from '../generated/prisma/enums.js';
import { AuthService } from './auth.service.js';
import { hashPassword, hashSessionToken } from './crypto.util.js';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    session: {
      create: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
  };
  let configService: { get: ReturnType<typeof vi.fn> };

  const now = new Date('2026-12-14T00:00:00.000Z');

  beforeEach(() => {
    prisma = {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
        findMany: vi.fn(),
        update: vi.fn(),
      },
      session: {
        create: vi.fn().mockResolvedValue({ id: 1 }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    configService = {
      get: vi.fn().mockReturnValue('test-secret'),
    };
    service = new AuthService(prisma as never, configService as unknown as ConfigService);
  });

  it('registers a customer with CUSTOMER role and creates a DB session', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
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

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'alice@example.com',
          role: Role.CUSTOMER,
        }),
      }),
    );
    expect(result.user.role).toBe(Role.CUSTOMER);
    expect(result.accessToken).toMatch(/^[a-f0-9]{64}$/);
    expect('passwordHash' in result.user).toBe(false);
    expect(prisma.session.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 1,
        tokenHash: hashSessionToken(result.accessToken),
        expiresAt: expect.any(Date),
      }),
    });
  });

  it('rejects duplicate email registration', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 1, email: 'alice@example.com' });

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
    prisma.user.findUnique.mockResolvedValue({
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
    expect(prisma.session.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 2,
        tokenHash: hashSessionToken(result.accessToken),
        expiresAt: expect.any(Date),
      }),
    });
  });

  it('revokes the DB session on logout', async () => {
    await service.logout('abc123token');
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: hashSessionToken('abc123token') },
    });
  });

  it('revokes all user sessions when deactivating a user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 5,
      email: 'cust@example.com',
      name: 'Customer',
      role: Role.CUSTOMER,
      isActive: true,
    });
    prisma.user.update.mockResolvedValue({
      id: 5,
      email: 'cust@example.com',
      name: 'Customer',
      role: Role.CUSTOMER,
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });

    await service.updateUserStatus(5, false, 1);
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 5 },
    });
  });

  it('rejects login for deactivated users', async () => {
    const passwordHash = await hashPassword('staffpass123');
    prisma.user.findUnique.mockResolvedValue({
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
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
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
