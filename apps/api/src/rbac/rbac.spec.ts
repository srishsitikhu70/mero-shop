import { BadRequestException, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { Role } from '../generated/prisma/enums.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { ADMIN_LOCKED_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from './rbac.constants.js';
import { RbacService } from './rbac.service.js';

function createMockRbacRepository() {
  let rows: Array<{ role: Role; permission: string }> = [];

  return {
    countPermissions: vi.fn(async () => rows.length),
    findPermissionsByRole: vi.fn(async (role: Role) => rows.filter((r) => r.role === role)),
    findAllRolePermissions: vi.fn(async () => rows),
    countUsersByRole: vi.fn(async () => [
      { role: Role.ADMIN, _count: { role: 1 } },
      { role: Role.STAFF, _count: { role: 2 } },
    ]),
    countUsersForRole: vi.fn(async (role: Role) => (role === Role.ADMIN ? 1 : 2)),
    createManyPermissions: vi.fn(async (data: Array<{ role: Role; permission: string }>) => {
      for (const item of data) {
        if (!rows.some((r) => r.role === item.role && r.permission === item.permission)) {
          rows.push(item);
        }
      }
    }),
    replaceRolePermissions: vi.fn(async (role: Role, permissions: string[]) => {
      rows = rows.filter((r) => r.role !== role);
      for (const permission of permissions) {
        if (!rows.some((r) => r.role === role && r.permission === permission)) {
          rows.push({ role, permission });
        }
      }
    }),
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
    const service = new RbacService(createMockRbacRepository() as never);

    const staffPerms = await service.getPermissionsForRole(Role.STAFF);
    expect(staffPerms).toEqual(DEFAULT_ROLE_PERMISSIONS[Role.STAFF]);

    const customerPerms = await service.getPermissionsForRole(Role.CUSTOMER);
    expect(customerPerms).toEqual([]);
  });

  it('updates role permissions and keeps ADMIN locked permissions', async () => {
    const service = new RbacService(createMockRbacRepository() as never);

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
    const service = new RbacService(createMockRbacRepository() as never);

    await expect(
      service.updateRolePermissions(Role.STAFF, ['nonexistent:perm']),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.updateRolePermissions('SUPERADMIN' as Role, ['orders:read']),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('PermissionsGuard allows when user has all required permissions and denies otherwise', async () => {
    const service = new RbacService(createMockRbacRepository() as never);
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
