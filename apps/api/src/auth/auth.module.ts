import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';
import { SessionAuthGuard } from './guards/session-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, SessionAuthGuard, RolesGuard],
  exports: [AuthService, AuthRepository, SessionAuthGuard, RolesGuard],
})
export class AuthModule {}
