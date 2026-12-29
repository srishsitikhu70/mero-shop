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
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { Role } from '../generated/prisma/enums.js';
import { Permissions } from '../rbac/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../rbac/guards/permissions.guard.js';
import { DEFAULT_ROLE_PERMISSIONS } from '../rbac/rbac.constants.js';
import { RbacService } from '../rbac/rbac.service.js';
import { ACCESS_TOKEN_COOKIE, ACCESS_TOKEN_TTL_SECONDS } from './auth.constants.js';
import type {
  AuthenticatedUser,
  CreateUserDto,
  LoginDto,
  RegisterDto,
  UpdateUserStatusDto,
} from './auth.types.js';
import { AuthService } from './auth.service.js';
import { extractSessionToken } from './crypto.util.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { SessionAuthGuard } from './guards/session-auth.guard.js';

function getSessionCookieOptions(): CookieOptions {
  const isCrossSiteHttps =
    process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  return {
    httpOnly: true,
    secure: isCrossSiteHttps,
    sameSite: isCrossSiteHttps ? 'none' : 'lax',
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  };
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    @Optional() private readonly rbacService?: RbacService,
  ) {}

  @Post('register')
  async register(
    @Body() body: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.registerCustomer(body);
    res.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, getSessionCookieOptions());
    return result;
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(body);
    res.cookie(ACCESS_TOKEN_COOKIE, result.accessToken, getSessionCookieOptions());
    return result;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = extractSessionToken(req.headers.authorization, req.headers.cookie);
    const { maxAge: _maxAge, ...clearOptions } = getSessionCookieOptions();
    res.clearCookie(ACCESS_TOKEN_COOKIE, clearOptions);
    return this.authService.logout(token);
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.sub);
  }

  @Post('staff')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  createStaffOrAdmin(@Body() body: CreateUserDto) {
    return this.authService.createUserByAdmin(body);
  }

  @Get('users')
  @UseGuards(SessionAuthGuard)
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
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('roles:read')
  listRoles() {
    if (this.rbacService) {
      return this.rbacService.listRolesWithPermissions();
    }
    return this.authService.listRoles();
  }

  @Patch('users/:id/status')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  updateUserStatus(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateUserStatusDto,
  ) {
    return this.authService.updateUserStatus(id, body?.isActive, actor.sub);
  }

  @Patch('users/:id')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  updateUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { name?: string; role?: Role; isActive?: boolean },
  ) {
    return this.authService.updateUserByAdmin(id, body, actor.sub);
  }

  @Delete('users/:id')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('users:write')
  deleteUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.authService.deleteUserByAdmin(id, actor.sub);
  }
}
