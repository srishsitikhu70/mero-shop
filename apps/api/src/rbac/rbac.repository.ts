import { Injectable } from '@nestjs/common';
import type { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class RbacRepository {
  constructor(private readonly prisma: PrismaService) {}

  countPermissions(): Promise<number> {
    return this.prisma.rolePermission.count();
  }

  findPermissionsByRole(role: Role) {
    return this.prisma.rolePermission.findMany({
      where: { role },
      select: { permission: true },
      orderBy: { permission: 'asc' },
    });
  }

  findAllRolePermissions() {
    return this.prisma.rolePermission.findMany({
      orderBy: { permission: 'asc' },
    });
  }

  countUsersByRole() {
    return this.prisma.user.groupBy({
      by: ['role'],
      _count: { role: true },
    });
  }

  countUsersForRole(role: Role): Promise<number> {
    return this.prisma.user.count({ where: { role } });
  }

  createManyPermissions(data: Array<{ role: Role; permission: string }>) {
    return this.prisma.rolePermission.createMany({
      data,
      skipDuplicates: true,
    });
  }

  async replaceRolePermissions(role: Role, permissions: string[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { role } });
      if (permissions.length > 0) {
        await tx.rolePermission.createMany({
          data: permissions.map((permission) => ({
            role,
            permission,
          })),
          skipDuplicates: true,
        });
      }
    });
  }
}
