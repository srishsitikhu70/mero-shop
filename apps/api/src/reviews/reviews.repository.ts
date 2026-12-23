import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class ReviewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActiveProductIdBySlug(slug: string) {
    return this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
  }

  findReviewsByProductId(productId: number) {
    return this.prisma.review.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createReview(data: {
    productId: number;
    userId: number | null;
    author: string;
    rating: number;
    comment: string;
  }) {
    return this.prisma.review.create({ data });
  }
}
