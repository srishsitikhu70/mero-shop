import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateReviewDto {
  author?: string;
  rating: number;
  comment: string;
}

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  async listByProductSlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const reviews = await this.prisma.review.findMany({
      where: { productId: product.id },
      orderBy: { createdAt: 'desc' },
    });

    const totalReviews = reviews.length;
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const averageRating = totalReviews > 0 ? Number((sum / totalReviews).toFixed(1)) : 0;

    return {
      reviews,
      totalReviews,
      averageRating,
    };
  }

  async createForProductSlug(
    slug: string,
    dto: CreateReviewDto,
    authUser?: { sub: number; name: string | null; email: string } | null,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const rating = Number(dto?.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer between 1 and 5');
    }

    const comment = typeof dto?.comment === 'string' ? dto.comment.trim() : '';
    if (!comment) {
      throw new BadRequestException('Review comment is required');
    }
    if (comment.length > 2000) {
      throw new BadRequestException('Review comment must be 2000 characters or fewer');
    }

    const providedAuthor = typeof dto?.author === 'string' ? dto.author.trim() : '';
    const author = authUser ? authUser.name?.trim() || providedAuthor || 'Customer' : providedAuthor;

    if (!author) {
      throw new BadRequestException('Reviewer name is required');
    }
    if (author.length > 80) {
      throw new BadRequestException('Reviewer name must be 80 characters or fewer');
    }

    return this.prisma.review.create({
      data: {
        productId: product.id,
        userId: authUser?.sub ?? null,
        author,
        rating,
        comment,
      },
    });
  }
}
