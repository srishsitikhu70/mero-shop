import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { Role } from '../generated/prisma/enums.js';
import { Permissions } from './decorators/permissions.decorator.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { RbacService } from './rbac.service.js';

@Controller('rbac')
export class RbacController {
  constructor(private readonly rbacService: RbacService) {}

  @Get('me')
  @UseGuards(SessionAuthGuard)
  async getMyPermissions(@CurrentUser() user: AuthenticatedUser) {
    const permissions = await this.rbacService.getPermissionsForRole(user.role);
    return {
      role: user.role,
      permissions,
    };
  }

  @Get('permissions')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('roles:read')
  listPermissions() {
    return this.rbacService.listPermissions();
  }

  @Get('roles')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('roles:read')
  listRoles() {
    return this.rbacService.listRolesWithPermissions();
  }

  @Patch('roles/:role/permissions')
  @UseGuards(SessionAuthGuard, PermissionsGuard)
  @Permissions('roles:write')
  updateRolePermissions(
    @Param('role') role: Role,
    @Body() body: { permissions: string[] },
  ) {
    return this.rbacService.updateRolePermissions(role, body?.permissions);
  }
}
