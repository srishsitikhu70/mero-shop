import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { Role } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { DEFAULT_JWT_SECRET } from '../auth.constants.js';
import type { AuthenticatedUser } from '../auth.types.js';
import { verifyJwt } from '../crypto.util.js';

type RequestWithUser = Request & { user?: AuthenticatedUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractToken(request);

    if (!token) {
      throw new UnauthorizedException('Missing authentication token');
    }

    const secret = this.getJwtSecret();

    let claims;
    try {
      claims = verifyJwt(token, secret);
    } catch {
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    if (this.prisma?.user?.findUnique) {
      const dbUser = await this.prisma.user.findUnique({
        where: { id: claims.sub },
        select: { id: true, email: true, role: true, name: true, isActive: true },
      });
      if (!dbUser || !dbUser.isActive) {
        throw new UnauthorizedException('Account is inactive or no longer exists');
      }
      request.user = {
        sub: dbUser.id,
        email: dbUser.email,
        role: dbUser.role,
        name: dbUser.name,
      };
      return true;
    }

    request.user = {
      sub: claims.sub,
      email: claims.email,
      role: claims.role as Role,
      name: claims.name,
    };
    return true;
  }

  private getJwtSecret(): string {
    const configured = this.configService.get<string>('JWT_SECRET')?.trim();
    if (configured) return configured;
    if (this.configService.get<string>('NODE_ENV') === 'production') {
      throw new UnauthorizedException('JWT_SECRET is not configured');
    }
    return DEFAULT_JWT_SECRET;
  }

  private extractToken(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (authHeader) {
      const [scheme, token] = authHeader.split(' ');
      if (scheme?.toLowerCase() === 'bearer' && token) {
        return token;
      }
    }

    const cookieHeader = request.headers.cookie;
    if (cookieHeader) {
      for (const part of cookieHeader.split(';')) {
        const [key, ...valueParts] = part.trim().split('=');
        if (key === 'accessToken' && valueParts.length > 0) {
          return decodeURIComponent(valueParts.join('='));
        }
      }
    }

    return null;
  }
}
