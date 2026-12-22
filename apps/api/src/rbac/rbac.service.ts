import { BadRequestException, Injectable } from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ADMIN_LOCKED_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  PERMISSIONS,
  ROLE_DESCRIPTIONS,
  type Permission,
} from './rbac.constants.js';

export interface RoleWithPermissions {
  name: Role;
  label: string;
  description: string;
  userCount: number;
  permissions: Permission[];
}

@Injectable()
export class RbacService {
  constructor(private readonly prisma: PrismaService) {}

  listPermissions() {
    return PERMISSION_DEFINITIONS;
  }

  async getPermissionsForRole(role: Role): Promise<Permission[]> {
    const totalCount = await this.prisma.rolePermission.count();
    if (totalCount === 0) {
      return [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])];
    }

    const rows = await this.prisma.rolePermission.findMany({
      where: { role },
      select: { permission: true },
      orderBy: { permission: 'asc' },
    });

    const validSet = new Set<string>(PERMISSIONS);
    return rows
      .map((r) => r.permission)
      .filter((p): p is Permission => validSet.has(p));
  }

  async hasPermissions(
    role: Role,
    requiredPermissions: Permission[],
  ): Promise<boolean> {
    if (requiredPermissions.length === 0) {
      return true;
    }

    const granted = await this.getPermissionsForRole(role);
    const grantedSet = new Set<string>(granted);
    return requiredPermissions.every((perm) => grantedSet.has(perm));
  }

  async listRolesWithPermissions(): Promise<RoleWithPermissions[]> {
    await this.ensureSeededDefaults();

    const [counts, rolePerms] = await Promise.all([
      this.prisma.user.groupBy({
        by: ['role'],
        _count: { role: true },
      }),
      this.prisma.rolePermission.findMany({
        orderBy: { permission: 'asc' },
      }),
    ]);

    const countMap = new Map(counts.map((c) => [c.role, c._count.role]));
    const permMap = new Map<Role, Permission[]>();

    for (const role of Object.values(Role)) {
      permMap.set(role, []);
    }

    const validSet = new Set<string>(PERMISSIONS);
    for (const row of rolePerms) {
      if (validSet.has(row.permission)) {
        permMap.get(row.role)?.push(row.permission as Permission);
      }
    }

    return Object.values(Role).map((role) => ({
      name: role,
      label: role.charAt(0) + role.slice(1).toLowerCase(),
      description: ROLE_DESCRIPTIONS[role],
      userCount: countMap.get(role) ?? 0,
      permissions: permMap.get(role) ?? [],
    }));
  }

  async updateRolePermissions(
    role: Role,
    permissions: string[],
  ): Promise<RoleWithPermissions> {
    if (!Object.values(Role).includes(role)) {
      throw new BadRequestException('Invalid role');
    }

    if (!Array.isArray(permissions)) {
      throw new BadRequestException('permissions must be an array');
    }

    const validSet = new Set<string>(PERMISSIONS);
    for (const perm of permissions) {
      if (typeof perm !== 'string' || !validSet.has(perm)) {
        throw new BadRequestException(`Invalid permission: ${String(perm)}`);
      }
    }

    const uniquePermissions = Array.from(new Set(permissions)) as Permission[];

    if (role === Role.ADMIN) {
      for (const locked of ADMIN_LOCKED_PERMISSIONS) {
        if (!uniquePermissions.includes(locked)) {
          uniquePermissions.push(locked);
        }
      }
    }

    await this.ensureSeededDefaults();

    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { role } });
      if (uniquePermissions.length > 0) {
        await tx.rolePermission.createMany({
          data: uniquePermissions.map((permission) => ({
            role,
            permission,
          })),
          skipDuplicates: true,
        });
      }
    });

    const userCount = await this.prisma.user.count({ where: { role } });
    return {
      name: role,
      label: role.charAt(0) + role.slice(1).toLowerCase(),
      description: ROLE_DESCRIPTIONS[role],
      userCount,
      permissions: uniquePermissions.sort(),
    };
  }

  async ensureSeededDefaults(): Promise<void> {
    const totalCount = await this.prisma.rolePermission.count();
    if (totalCount > 0) {
      return;
    }

    const data: Array<{ role: Role; permission: string }> = [];
    for (const role of Object.values(Role)) {
      for (const permission of DEFAULT_ROLE_PERMISSIONS[role]) {
        data.push({ role, permission });
      }
    }

    if (data.length > 0) {
      await this.prisma.rolePermission.createMany({
        data,
        skipDuplicates: true,
      });
    }
  }
}
