import { Body, Controller, Get, Headers, Optional, Param, Post } from '@nestjs/common';
import { extractSessionToken, hashSessionToken } from '../auth/crypto.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ReviewsService, type CreateReviewDto } from './reviews.service.js';

@Controller('products/:slug/reviews')
export class ReviewsController {
  constructor(
    private readonly reviewsService: ReviewsService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  @Get()
  listReviews(@Param('slug') slug: string) {
    return this.reviewsService.listByProductSlug(slug);
  }

  @Post()
  async createReview(
    @Param('slug') slug: string,
    @Body() body: CreateReviewDto,
    @Headers('authorization') authHeader?: string,
    @Headers('cookie') cookieHeader?: string,
  ) {
    const authUser = await this.tryExtractUser(authHeader, cookieHeader);
    return this.reviewsService.createForProductSlug(slug, body, authUser);
  }

  private async tryExtractUser(
    authHeader?: string,
    cookieHeader?: string,
  ): Promise<{ sub: number; name: string | null; email: string } | null> {
    const token = extractSessionToken(authHeader, cookieHeader);
    if (!token || !this.prisma?.session?.findUnique) return null;

    try {
      const tokenHash = hashSessionToken(token);
      const session = await this.prisma.session.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: { id: true, name: true, email: true, isActive: true },
          },
        },
      });
      if (!session || session.expiresAt.getTime() <= Date.now() || !session.user?.isActive) {
        return null;
      }
      return {
        sub: session.user.id,
        name: session.user.name,
        email: session.user.email,
      };
    } catch {
      return null;
    }
  }
}
