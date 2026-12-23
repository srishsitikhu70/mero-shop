import { Injectable } from '@nestjs/common';
import type { User } from '../generated/prisma/client.js';
import type { Role } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  findUserByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findUserById(id: number): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  createUser(data: {
    email: string;
    name: string | null;
    passwordHash: string;
    role: Role;
    isActive: boolean;
  }): Promise<User> {
    return this.prisma.user.create({ data });
  }

  listUsers(role?: Role): Promise<User[]> {
    return this.prisma.user.findMany({
      where: role ? { role } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  updateUser(
    id: number,
    data: { name?: string | null; role?: Role; isActive?: boolean },
  ): Promise<User> {
    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  deleteUser(id: number): Promise<User> {
    return this.prisma.user.delete({ where: { id } });
  }

  countOtherActiveAdmins(excludedUserId: number, adminRole: Role): Promise<number> {
    return this.prisma.user.count({
      where: {
        id: { not: excludedUserId },
        role: adminRole,
        isActive: true,
      },
    });
  }

  countUsersByRole() {
    return this.prisma.user.groupBy({
      by: ['role'],
      _count: { role: true },
    });
  }

  createSession(data: { userId: number; tokenHash: string; expiresAt: Date }) {
    return this.prisma.session.create({ data });
  }

  deleteSessionByTokenHash(tokenHash: string) {
    return this.prisma.session.deleteMany({ where: { tokenHash } });
  }

  deleteSessionsByUserId(userId: number) {
    return this.prisma.session.deleteMany({ where: { userId } });
  }
}
