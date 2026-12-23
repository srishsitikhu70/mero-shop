import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import type { User } from '../generated/prisma/client.js';
import { Role } from '../generated/prisma/enums.js';
import { DEFAULT_ROLE_PERMISSIONS, type Permission } from '../rbac/rbac.constants.js';
import { RbacService } from '../rbac/rbac.service.js';
import { ACCESS_TOKEN_TTL_SECONDS } from './auth.constants.js';
import { AuthRepository } from './auth.repository.js';
import type {
  AuthTokensResponse,
  CreateUserDto,
  LoginDto,
  RegisterDto,
  SanitizedUser,
} from './auth.types.js';
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from './crypto.util.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    @Optional() private readonly rbacService?: RbacService,
  ) {}

  async registerCustomer(dto: RegisterDto): Promise<AuthTokensResponse> {
    const email = this.normalizeAndValidateEmail(dto?.email);
    this.validatePassword(dto?.password);
    const name = this.normalizeName(dto?.name);

    const existing = await this.authRepository.findUserByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await hashPassword(dto.password);
    const user = await this.authRepository.createUser({
      email,
      name,
      passwordHash,
      role: Role.CUSTOMER,
      isActive: true,
    });

    return this.issueAccessToken(user);
  }

  async login(dto: LoginDto): Promise<AuthTokensResponse> {
    const email = this.normalizeAndValidateEmail(dto?.email);
    if (typeof dto?.password !== 'string' || dto.password.length === 0) {
      throw new BadRequestException('Password is required');
    }

    const user = await this.authRepository.findUserByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await verifyPassword(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Account is deactivated');
    }

    return this.issueAccessToken(user);
  }

  async logout(token?: string | null): Promise<{ message: string }> {
    if (token) {
      await this.authRepository.deleteSessionByTokenHash(hashSessionToken(token));
    }
    return { message: 'Logged out successfully' };
  }

  async listRoles() {
    const counts = await this.authRepository.countUsersByRole();
    const countMap = new Map(counts.map((c) => [c.role, c._count.role]));

    const descriptions: Record<Role, string> = {
      [Role.ADMIN]: 'Full administrative access to orders, catalog, users, and roles.',
      [Role.STAFF]: 'Operations access for order fulfillment and customer lookup.',
      [Role.CUSTOMER]: 'Standard storefront shopper with cart, checkout, and order history.',
    };

    return Object.values(Role).map((role) => ({
      name: role,
      label: role.charAt(0) + role.slice(1).toLowerCase(),
      description: descriptions[role],
      userCount: countMap.get(role) ?? 0,
    }));
  }

  async getProfile(userId: number): Promise<SanitizedUser> {
    const user = await this.authRepository.findUserById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedException('User not found or inactive');
    }
    const permissions = await this.resolvePermissions(user.role);
    return this.sanitizeUser(user, permissions);
  }

  async createUserByAdmin(dto: CreateUserDto): Promise<SanitizedUser> {
    const email = this.normalizeAndValidateEmail(dto?.email);
    this.validatePassword(dto?.password);
    const name = this.normalizeName(dto?.name);
    const role = dto?.role ?? Role.STAFF;

    if (!Object.values(Role).includes(role)) {
      throw new BadRequestException('Invalid role');
    }

    const existing = await this.authRepository.findUserByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await hashPassword(dto.password);
    const user = await this.authRepository.createUser({
      email,
      name,
      passwordHash,
      role,
      isActive: true,
    });

    return this.sanitizeUser(user);
  }

  async listUsers(roleFilter?: Role): Promise<SanitizedUser[]> {
    const users = await this.authRepository.listUsers(roleFilter);
    return users.map((user) => this.sanitizeUser(user));
  }

  async updateUserStatus(
    userId: number,
    isActive: boolean,
    actorId?: number,
  ): Promise<SanitizedUser> {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean');
    }

    const existing = await this.authRepository.findUserById(userId);
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (!isActive && actorId !== undefined && userId === actorId) {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    if (!isActive && existing.role === Role.ADMIN && existing.isActive) {
      await this.ensureAnotherActiveAdminExists(userId);
    }

    const updated = await this.authRepository.updateUser(userId, { isActive });

    if (!isActive) {
      await this.authRepository.deleteSessionsByUserId(userId);
    }

    return this.sanitizeUser(updated);
  }

  async updateUserByAdmin(
    userId: number,
    dto: { name?: string; role?: Role; isActive?: boolean },
    actorId?: number,
  ): Promise<SanitizedUser> {
    const existing = await this.authRepository.findUserById(userId);
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (dto?.role !== undefined && !Object.values(Role).includes(dto.role)) {
      throw new BadRequestException('Invalid role');
    }

    if (dto?.isActive !== undefined && typeof dto.isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean');
    }

    if (actorId !== undefined && userId === actorId) {
      if (dto?.isActive === false) {
        throw new BadRequestException('You cannot deactivate your own account');
      }
      if (dto?.role !== undefined && dto.role !== existing.role) {
        throw new BadRequestException('You cannot change your own role');
      }
    }

    const losesAdminAccess =
      existing.role === Role.ADMIN &&
      existing.isActive &&
      ((dto?.role !== undefined && dto.role !== Role.ADMIN) || dto?.isActive === false);
    if (losesAdminAccess) {
      await this.ensureAnotherActiveAdminExists(userId);
    }

    const updated = await this.authRepository.updateUser(userId, {
      name: dto?.name !== undefined ? this.normalizeName(dto.name) : undefined,
      role: dto?.role,
      isActive: dto?.isActive,
    });

    if (dto?.isActive === false) {
      await this.authRepository.deleteSessionsByUserId(userId);
    }

    return this.sanitizeUser(updated);
  }

  async deleteUserByAdmin(userId: number, actorId?: number): Promise<{ deleted: true }> {
    const existing = await this.authRepository.findUserById(userId);
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (actorId !== undefined && userId === actorId) {
      throw new BadRequestException('You cannot delete your own account');
    }

    if (existing.role === Role.ADMIN && existing.isActive) {
      await this.ensureAnotherActiveAdminExists(userId);
    }

    await this.authRepository.deleteUser(userId);
    return { deleted: true };
  }

  private async ensureAnotherActiveAdminExists(excludedUserId: number): Promise<void> {
    const otherAdmins = await this.authRepository.countOtherActiveAdmins(
      excludedUserId,
      Role.ADMIN,
    );
    if (otherAdmins === 0) {
      throw new BadRequestException('At least one active ADMIN account must remain');
    }
  }

  private async issueAccessToken(user: User): Promise<AuthTokensResponse> {
    const accessToken = generateSessionToken();
    const tokenHash = hashSessionToken(accessToken);
    const expiresAt = new Date(Date.now() + ACCESS_TOKEN_TTL_SECONDS * 1000);

    await this.authRepository.createSession({
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    const permissions = await this.resolvePermissions(user.role);
    return {
      user: this.sanitizeUser(user, permissions),
      accessToken,
    };
  }

  private async resolvePermissions(role: Role): Promise<Permission[]> {
    if (this.rbacService) {
      return this.rbacService.getPermissionsForRole(role);
    }
    return [...(DEFAULT_ROLE_PERMISSIONS[role] ?? [])];
  }

  private sanitizeUser(user: User, permissions?: Permission[]): SanitizedUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      ImageUrl: user.ImageUrl ?? null,
      role: user.role,
      ...(permissions ? { permissions } : {}),
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private normalizeAndValidateEmail(rawEmail: unknown): string {
    if (typeof rawEmail !== 'string') {
      throw new BadRequestException('Email is required');
    }
    const email = rawEmail.trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      throw new BadRequestException('Invalid email format');
    }
    return email;
  }

  private validatePassword(password: unknown): void {
    if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
      throw new BadRequestException(
        `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`,
      );
    }
  }

  private normalizeName(rawName: unknown): string | null {
    if (typeof rawName !== 'string') {
      return null;
    }
    const trimmed = rawName.trim();
    return trimmed.length > 0 ? trimmed : null;
  }
}
