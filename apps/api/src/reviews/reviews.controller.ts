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
  ) {
    const authUser = this.tryExtractUser(authHeader);
    return this.reviewsService.createForProductSlug(slug, body, authUser);
  }

  private tryExtractUser(
    authHeader?: string,
  ): { sub: number; name: string | null; email: string } | null {
    if (!authHeader) return null;
    const [scheme, token] = authHeader.split(' ');
    if (scheme?.toLowerCase() !== 'bearer' || !token) return null;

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
