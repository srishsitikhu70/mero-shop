import { Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DEFAULT_JWT_SECRET } from '../auth/auth.constants.js';
import { verifyJwt } from '../auth/crypto.util.js';
import { ReviewsService, type CreateReviewDto } from './reviews.service.js';

@Controller('products/:slug/reviews')
export class ReviewsController {
  constructor(
    private readonly reviewsService: ReviewsService,
    private readonly configService: ConfigService,
  ) {}

  @Get()
  listReviews(@Param('slug') slug: string) {
    return this.reviewsService.listByProductSlug(slug);
  }

  @Post()
  createReview(
    @Param('slug') slug: string,
    @Body() body: CreateReviewDto,
    @Headers('authorization') authHeader?: string,
    @Headers('cookie') cookieHeader?: string,
  ) {
    const authUser = this.tryExtractUser(authHeader, cookieHeader);
    return this.reviewsService.createForProductSlug(slug, body, authUser);
  }

  private tryExtractUser(
    authHeader?: string,
    cookieHeader?: string,
  ): { sub: number; name: string | null; email: string } | null {
    let token: string | null = null;
    if (authHeader) {
      const [scheme, value] = authHeader.split(' ');
      if (scheme?.toLowerCase() === 'bearer' && value) {
        token = value;
      }
    }

    if (!token && cookieHeader) {
      for (const part of cookieHeader.split(';')) {
        const [key, ...valueParts] = part.trim().split('=');
        if (key === 'accessToken' && valueParts.length > 0) {
          token = decodeURIComponent(valueParts.join('='));
          break;
        }
      }
    }

    if (!token) return null;

    try {
      const secret = this.configService.get<string>('JWT_SECRET') || DEFAULT_JWT_SECRET;
      const claims = verifyJwt(token, secret);
      return {
        sub: claims.sub,
        name: claims.name,
        email: claims.email,
      };
    } catch {
      return null;
    }
  }
}
