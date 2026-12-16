import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Role } from '../generated/prisma/enums.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { ADMIN_LOCKED_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from './rbac.constants.js';
import { RbacService } from './rbac.service.js';

function createMockPrisma() {
  let rows: Array<{ role: Role; permission: string }> = [];

  return {
    rolePermission: {
      count: vi.fn(async () => rows.length),
      findMany: vi.fn(async ({ where }: { where?: { role?: Role } } = {}) => {
        if (where?.role) {
          return rows.filter((r) => r.role === where.role);
        }
        return rows;
      }),
      deleteMany: vi.fn(async ({ where }: { where: { role: Role } }) => {
        rows = rows.filter((r) => r.role !== where.role);
      }),
      createMany: vi.fn(
        async ({ data }: { data: Array<{ role: Role; permission: string }> }) => {
          for (const item of data) {
            if (!rows.some((r) => r.role === item.role && r.permission === item.permission)) {
              rows.push(item);
            }
          }
        },
      ),
    },
    user: {
      groupBy: vi.fn(async () => [
        { role: Role.ADMIN, _count: { role: 1 } },
        { role: Role.STAFF, _count: { role: 2 } },
      ]),
      count: vi.fn(async ({ where }: { where: { role: Role } }) =>
        where.role === Role.ADMIN ? 1 : 2,
      ),
    },
    $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        rolePermission: {
          deleteMany: vi.fn(async ({ where }: { where: { role: Role } }) => {
            rows = rows.filter((r) => r.role !== where.role);
          }),
          createMany: vi.fn(
            async ({ data }: { data: Array<{ role: Role; permission: string }> }) => {
              for (const item of data) {
                if (!rows.some((r) => r.role === item.role && r.permission === item.permission)) {
                  rows.push(item);
                }
              }
            },
          ),
        },
      }),
    ),
  };
}

function makeContext(user?: { role: Role }): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RbacService & PermissionsGuard', () => {
  it('falls back to default role permissions when table is empty', async () => {
    const prisma = createMockPrisma();
    const service = new RbacService(prisma as never);

    const staffPerms = await service.getPermissionsForRole(Role.STAFF);
    expect(staffPerms).toEqual(DEFAULT_ROLE_PERMISSIONS[Role.STAFF]);

    const customerPerms = await service.getPermissionsForRole(Role.CUSTOMER);
    expect(customerPerms).toEqual([]);
  });

  it('updates role permissions and keeps ADMIN locked permissions', async () => {
    const prisma = createMockPrisma();
    const service = new RbacService(prisma as never);

    const updatedStaff = await service.updateRolePermissions(Role.STAFF, [
      'orders:read',
      'products:read',
    ]);
    expect(updatedStaff.permissions).toEqual(['orders:read', 'products:read']);

    const updatedAdmin = await service.updateRolePermissions(Role.ADMIN, ['dashboard:read']);
    for (const locked of ADMIN_LOCKED_PERMISSIONS) {
      expect(updatedAdmin.permissions).toContain(locked);
    }
    expect(updatedAdmin.permissions).toContain('dashboard:read');
  });

  it('rejects unknown permissions and invalid roles', async () => {
    const prisma = createMockPrisma();
    const service = new RbacService(prisma as never);

    await expect(
      service.updateRolePermissions(Role.STAFF, ['nonexistent:perm']),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.updateRolePermissions('SUPERADMIN' as Role, ['orders:read']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('PermissionsGuard allows when user has all required permissions and denies otherwise', async () => {
    const prisma = createMockPrisma();
    const service = new RbacService(prisma as never);
    const reflector = new Reflector();
    const guard = new PermissionsGuard(reflector, service);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['orders:read', 'orders:write']);
    await expect(guard.canActivate(makeContext({ role: Role.STAFF }))).resolves.toBe(true);

    vi.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['users:write']);
    await expect(guard.canActivate(makeContext({ role: Role.STAFF }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(guard.canActivate(makeContext(undefined))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
