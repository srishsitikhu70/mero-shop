import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Optional,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Role } from '../generated/prisma/enums.js';
import { Permissions } from '../rbac/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../rbac/guards/permissions.guard.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../rbac/rbac.constants.js';
import { RbacService } from '../rbac/rbac.service.js';
import type {
  AuthenticatedUser,
  CreateUserDto,
  LoginDto,
  RegisterDto,
  UpdateUserStatusDto,
} from './auth.types.js';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Optional() private readonly rbacService?: RbacService,
  ) {}

  @Post('register')
  register(@Body() body: RegisterDto) {
    return this.authService.registerCustomer(body);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout() {
    return this.authService.logout();
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.sub);
  }

  @Post('staff')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  createStaffOrAdmin(@Body() body: CreateUserDto) {
    return this.authService.createUserByAdmin(body);
  }

  @Get('users')
  @UseGuards(JwtAuthGuard)
  async listUsers(@CurrentUser() user: AuthenticatedUser, @Query('role') role?: Role) {
    const perms = this.rbacService
      ? await this.rbacService.getPermissionsForRole(user.role)
      : DEFAULT_ROLE_PERMISSIONS[user.role] ?? [];
    const canReadAll = perms.includes('users:read');
    const canReadCustomers = perms.includes('customers:read');

    if (!canReadAll && !canReadCustomers) {
      throw new ForbiddenException('You do not have permission to access this resource');
    }

    if (canReadAll && role !== undefined && !Object.values(Role).includes(role)) {
      throw new BadRequestException('Invalid role filter');
    }

    const effectiveRole = canReadAll ? role : Role.CUSTOMER;
    return this.authService.listUsers(effectiveRole);
  }

  @Get('roles')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('roles:read')
  listRoles() {
    if (this.rbacService) {
      return this.rbacService.listRolesWithPermissions();
    }
    return this.authService.listRoles();
  }

  @Patch('users/:id/status')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  updateUserStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateUserStatusDto,
  ) {
    return this.authService.updateUserStatus(id, body?.isActive, actor.sub);
  }

  @Patch('users/:id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  updateUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name?: string; role?: Role; isActive?: boolean },
  ) {
    return this.authService.updateUserByAdmin(id, body, actor.sub);
  }

  @Delete('users/:id')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  deleteUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.authService.deleteUserByAdmin(id, actor.sub);
  }
}
