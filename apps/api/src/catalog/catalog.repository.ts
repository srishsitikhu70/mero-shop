import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CatalogRepository {
  constructor(private readonly prisma: PrismaService) {}

  findCategoriesWithActiveCount() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { products: { where: { isActive: true } } },
        },
      },
    });
  }

  findProductIdsByMinRating(minRating: number) {
    return this.prisma.review.groupBy({
      by: ['productId'],
      having: {
        rating: {
          _avg: { gte: minRating },
        },
      },
    });
  }

  findProductsByIds(ids: number[], filters: { featured?: boolean; flashSale?: boolean }) {
    return this.prisma.product.findMany({
      where: {
        id: { in: ids },
        isActive: true,
        ...(filters.featured ? { isFeatured: true } : {}),
        ...(filters.flashSale
          ? { isFlashSale: true, flashSaleEndsAt: { gt: new Date() } }
          : {}),
      },
      include: {
        category: true,
        variants: { orderBy: { id: 'asc' } },
      },
    });
  }

  findProducts(
    where: Prisma.ProductWhereInput,
    orderBy: Prisma.ProductOrderByWithRelationInput,
    skip: number,
    take: number,
  ) {
    return this.prisma.product.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        category: true,
        variants: {
          orderBy: { id: 'asc' },
        },
      },
    });
  }

  countProducts(where: Prisma.ProductWhereInput): Promise<number> {
    return this.prisma.product.count({ where });
  }

  async findMaxActivePrice(): Promise<number> {
    const agg = await this.prisma.product.aggregate({
      where: { isActive: true },
      _max: { basePrice: true },
    });
    return Number(agg._max.basePrice ?? 0);
  }

  findActiveProductBySlug(slug: string) {
    return this.prisma.product.findFirst({
      where: { slug, isActive: true },
      include: {
        category: true,
        variants: {
          orderBy: { id: 'asc' },
        },
      },
    });
  }

  getReviewStatsByProductIds(productIds: number[]) {
    return this.prisma.review.groupBy({
      by: ['productId'],
      where: { productId: { in: productIds } },
      _avg: { rating: true },
      _count: { rating: true },
    });
  }
}
