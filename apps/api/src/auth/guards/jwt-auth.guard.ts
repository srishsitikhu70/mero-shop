import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthenticatedUser } from '../auth.types.js';
import { extractSessionToken, hashSessionToken } from '../crypto.util.js';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = extractSessionToken(
      request.headers.authorization,
      request.headers.cookie,
    );

    if (!token) {
      throw new UnauthorizedException('Missing authentication token');
    }

    if (!this.prisma?.session?.findUnique) {
      throw new UnauthorizedException('Authentication service unavailable');
    }

    const tokenHash = hashSessionToken(token);
    const session = await this.prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, email: true, role: true, name: true, isActive: true },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    if (session.expiresAt.getTime() <= Date.now()) {
      await this.prisma.session.deleteMany?.({ where: { id: session.id } });
      throw new UnauthorizedException('Session expired');
    }

    if (!session.user || !session.user.isActive) {
      throw new UnauthorizedException('Account is inactive or no longer exists');
    }

    request.user = {
      sub: session.user.id,
      email: session.user.email,
      role: session.user.role,
      name: session.user.name,
    };
    return true;
  }
}
