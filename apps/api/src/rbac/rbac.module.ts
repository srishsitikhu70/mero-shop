import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PermissionsGuard } from './guards/permissions.guard.js';
import { RbacController } from './rbac.controller.js';
import { RbacRepository } from './rbac.repository.js';
import { RbacService } from './rbac.service.js';

@Global()
@Module({
  imports: [AuthModule],
  controllers: [RbacController],
  providers: [RbacService, RbacRepository, PermissionsGuard],
  exports: [RbacService, RbacRepository, PermissionsGuard],
})
export class RbacModule {}
