import {
  Body,
  Controller,
  ForbiddenException,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { RbacService } from '../rbac/rbac.service.js';
import { UploadsService } from './uploads.service.js';

@Controller('uploads')
export class UploadsController {
  constructor(
    private readonly uploadsService: UploadsService,
    private readonly rbacService: RbacService,
  ) {}

  @Post('cloudinary-signature')
  @UseGuards(SessionAuthGuard)
  async getCloudinarySignature(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { folder?: string },
  ) {
    const perms = await this.rbacService.getPermissionsForRole(user.role);
    const canUpload =
      perms.includes('products:write') || perms.includes('categories:write');

    if (!canUpload) {
      throw new ForbiddenException(
        'You do not have permission to upload images',
      );
    }

    return this.uploadsService.createCloudinarySignature(body?.folder);
  }
}
