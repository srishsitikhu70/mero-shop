import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Role } from '../generated/prisma/enums.js';
import { hashSessionToken } from './crypto.util.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

function createHttpContext(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard & RolesGuard', () => {
  const configService = {
    get: vi.fn().mockReturnValue('guard-test-secret'),
  } as unknown as ConfigService;

  it('allows valid DB session token from Bearer header and attaches user', async () => {
    const rawToken = 'valid-session-token-1';
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 10,
          expiresAt: new Date(Date.now() + 60_000),
          user: {
            id: 1,
            email: 'admin@example.com',
            role: Role.ADMIN,
            name: 'Admin',
            isActive: true,
          },
        }),
        deleteMany: vi.fn(),
      },
    };
    const guard = new JwtAuthGuard(configService, prisma as never);
    const request: Record<string, unknown> = {
      headers: { authorization: `Bearer ${rawToken}` },
    };

    const allowed = await guard.canActivate(createHttpContext(request));
    expect(allowed).toBe(true);
    expect(prisma.session.findUnique).toHaveBeenCalledWith({
      where: { tokenHash: hashSessionToken(rawToken) },
      include: {
        user: {
          select: { id: true, email: true, role: true, name: true, isActive: true },
        },
      },
    });
    expect(request.user).toEqual({
      sub: 1,
      email: 'admin@example.com',
      role: Role.ADMIN,
      name: 'Admin',
    });
  });

  it('allows valid DB session token from accessToken cookie', async () => {
    const rawToken = 'cookie-session-token';
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 11,
          expiresAt: new Date(Date.now() + 60_000),
          user: {
            id: 3,
            email: 'customer@example.com',
            role: Role.CUSTOMER,
            name: 'Customer',
            isActive: true,
          },
        }),
        deleteMany: vi.fn(),
      },
    };
    const guard = new JwtAuthGuard(configService, prisma as never);
    const request: Record<string, unknown> = {
      headers: { cookie: `other=1; accessToken=${rawToken}` },
    };

    expect(await guard.canActivate(createHttpContext(request))).toBe(true);
    expect(request.user).toEqual({
      sub: 3,
      email: 'customer@example.com',
      role: Role.CUSTOMER,
      name: 'Customer',
    });
  });

  it('rejects expired sessions and cleans them up', async () => {
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 12,
          expiresAt: new Date(Date.now() - 1000),
          user: {
            id: 2,
            email: 'staff@example.com',
            role: Role.STAFF,
            name: 'Staff',
            isActive: true,
          },
        }),
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const guard = new JwtAuthGuard(configService, prisma as never);

    await expect(
      guard.canActivate(createHttpContext({ headers: { authorization: 'Bearer expired' } })),
    ).rejects.toThrow(UnauthorizedException);
    expect(prisma.session.deleteMany).toHaveBeenCalledWith({ where: { id: 12 } });
  });

  it('rejects deactivated users and uses live role from database', async () => {
    const prisma = {
      session: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({
            id: 13,
            expiresAt: new Date(Date.now() + 60_000),
            user: {
              id: 2,
              email: 'staff@example.com',
              role: Role.STAFF,
              name: 'Staff',
              isActive: false,
            },
          })
          .mockResolvedValueOnce({
            id: 14,
            expiresAt: new Date(Date.now() + 60_000),
            user: {
              id: 2,
              email: 'staff@example.com',
              role: Role.CUSTOMER,
              name: 'Staff',
              isActive: true,
            },
          }),
        deleteMany: vi.fn(),
      },
    };
    const guard = new JwtAuthGuard(configService, prisma as never);

    await expect(
      guard.canActivate(createHttpContext({ headers: { authorization: 'Bearer tok' } })),
    ).rejects.toThrow(UnauthorizedException);

    const request: Record<string, unknown> = {
      headers: { authorization: 'Bearer tok' },
    };
    expect(await guard.canActivate(createHttpContext(request))).toBe(true);
    expect((request.user as { role: Role }).role).toBe(Role.CUSTOMER);
  });

  it('rejects missing or unknown token', async () => {
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue(null),
        deleteMany: vi.fn(),
      },
    };
    const guard = new JwtAuthGuard(configService, prisma as never);

    await expect(guard.canActivate(createHttpContext({ headers: {} }))).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(createHttpContext({ headers: { authorization: 'Bearer unknown' } })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('enforces @Roles metadata in RolesGuard', () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue([Role.ADMIN, Role.STAFF]),
    } as unknown as Reflector;
    const rolesGuard = new RolesGuard(reflector);

    expect(
      rolesGuard.canActivate(createHttpContext({ user: { role: Role.STAFF } })),
    ).toBe(true);

    expect(() =>
      rolesGuard.canActivate(createHttpContext({ user: { role: Role.CUSTOMER } })),
    ).toThrow(ForbiddenException);
  });
});
