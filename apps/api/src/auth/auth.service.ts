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
import { VouchersService } from '../vouchers/vouchers.service.js';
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
import {
  validateCreateUserDto,
  validateLoginDto,
  validateRegisterDto,
  validateUpdateUserDto,
} from './dto/auth.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly authRepository: AuthRepository,
    @Optional() private readonly rbacService?: RbacService,
    @Optional() private readonly vouchersService?: VouchersService,
  ) {}

  async registerCustomer(dto: RegisterDto): Promise<AuthTokensResponse> {
    const { email, password, name } = validateRegisterDto(dto);

    const existing = await this.authRepository.findUserByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await hashPassword(password);
    const user = await this.authRepository.createUser({
      email,
      name,
      passwordHash,
      role: Role.CUSTOMER,
      isActive: true,
    });

    await this.vouchersService?.assignNewUserVouchers(user.id);

    return this.issueAccessToken(user);
  }

  async login(dto: LoginDto): Promise<AuthTokensResponse> {
    const { email, password } = validateLoginDto(dto);

    const user = await this.authRepository.findUserByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await verifyPassword(password, user.passwordHash);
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
    const { email, password, name, role } = validateCreateUserDto(dto);

    const existing = await this.authRepository.findUserByEmail(email);
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await hashPassword(password);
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

    const validated = validateUpdateUserDto(dto);

    if (actorId !== undefined && userId === actorId) {
      if (validated.isActive === false) {
        throw new BadRequestException('You cannot deactivate your own account');
      }
      if (validated.role !== undefined && validated.role !== existing.role) {
        throw new BadRequestException('You cannot change your own role');
      }
    }

    const losesAdminAccess =
      existing.role === Role.ADMIN &&
      existing.isActive &&
      ((validated.role !== undefined && validated.role !== Role.ADMIN) ||
        validated.isActive === false);
    if (losesAdminAccess) {
      await this.ensureAnotherActiveAdminExists(userId);
    }

    const updated = await this.authRepository.updateUser(userId, validated);

    if (validated.isActive === false) {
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
}
