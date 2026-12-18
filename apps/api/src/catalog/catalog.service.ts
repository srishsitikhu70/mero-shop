import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SearchService } from '../search/search.service.js';

export type ProductSort = 'newest' | 'price_asc' | 'price_desc';

export interface ListProductsQuery {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
  sort?: ProductSort;
  featured?: boolean;
  flashSale?: boolean;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly searchService?: SearchService,
  ) {}

  listCategories() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: { products: true },
        },
      },
    });
  }

  async listProducts(query: ListProductsQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 12));
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      isActive: true,
    };

    if (query.featured) {
      where.isFeatured = true;
    }

    if (query.flashSale) {
      where.isFlashSale = true;
    }

    if (query.category && query.category.trim().length > 0) {
      where.category = { slug: query.category.trim() };
    }

    const minPrice =
      query.minPrice !== undefined && !Number.isNaN(query.minPrice) ? query.minPrice : undefined;
    const maxPrice =
      query.maxPrice !== undefined && !Number.isNaN(query.maxPrice) ? query.maxPrice : undefined;
    const minRating =
      query.minRating !== undefined && !Number.isNaN(query.minRating) && query.minRating >= 1
        ? query.minRating
        : undefined;

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {
        ...(minPrice !== undefined ? { gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
      };
    }

    if (minRating !== undefined && this.prisma.review?.groupBy) {
      const ratedGroups = await this.prisma.review.groupBy({
        by: ['productId'],
        having: {
          rating: {
            _avg: { gte: minRating },
          },
        },
      });
      const ratedIds = ratedGroups.map((g) => g.productId);
      if (ratedIds.length === 0) {
        return {
          items: [],
          total: 0,
          page,
          limit,
          totalPages: 1,
        };
      }
      where.id = { in: ratedIds };
    }

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.trim();

      if (this.searchService && minRating === undefined) {
        const esResult = await this.searchService.searchProducts({
          search: term,
          category: query.category,
          sort: query.sort,
          minPrice,
          maxPrice,
          page,
          limit,
        });

        if (esResult) {
          if (esResult.ids.length === 0) {
            return {
              items: [],
              total: esResult.total,
              page,
              limit,
              totalPages: Math.max(1, Math.ceil(esResult.total / limit)),
            };
          }

          const matched = await this.prisma.product.findMany({
            where: { id: { in: esResult.ids }, isActive: true },
            include: {
              category: true,
              variants: { orderBy: { id: 'asc' } },
            },
          });

          const byId = new Map(matched.map((p) => [p.id, p]));
          const ordered = esResult.ids
            .map((id) => byId.get(id))
            .filter((p): p is NonNullable<typeof p> => Boolean(p));

          return {
            items: await this.attachRatingSummaries(ordered),
            total: esResult.total,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(esResult.total / limit)),
          };
        }
      }

      const tokens = term.split(/\s+/).filter(Boolean);
      if (tokens.length > 1) {
        where.AND = tokens.map((token) => ({
          OR: [
            { name: { contains: token, mode: 'insensitive' } },
            { description: { contains: token, mode: 'insensitive' } },
          ],
        }));
      } else {
        where.OR = [
          { name: { contains: term, mode: 'insensitive' } },
          { description: { contains: term, mode: 'insensitive' } },
        ];
      }
    }

    let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
    if (query.sort === 'price_asc') {
      orderBy = { basePrice: 'asc' };
    } else if (query.sort === 'price_desc') {
      orderBy = { basePrice: 'desc' };
    }

    const [items, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          category: true,
          variants: {
            orderBy: { id: 'asc' },
          },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: await this.attachRatingSummaries(items),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getProductBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      include: {
        category: true,
        variants: {
          orderBy: { id: 'asc' },
        },
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const [withRating] = await this.attachRatingSummaries([product]);
    return withRating;
  }

  private async attachRatingSummaries<T extends { id: number }>(
    products: T[],
  ): Promise<Array<T & { averageRating: number; reviewCount: number }>> {
    if (products.length === 0 || !this.prisma.review?.groupBy) {
      return products.map((p) => ({ ...p, averageRating: 0, reviewCount: 0 }));
    }

    const stats = await this.prisma.review.groupBy({
      by: ['productId'],
      where: { productId: { in: products.map((p) => p.id) } },
      _avg: { rating: true },
      _count: { rating: true },
    });

    const map = new Map(
      stats.map((s) => [
        s.productId,
        {
          averageRating: Number((s._avg.rating ?? 0).toFixed(1)),
          reviewCount: s._count.rating,
        },
      ]),
    );

    return products.map((p) => {
      const summary = map.get(p.id);
      return {
        ...p,
        averageRating: summary?.averageRating ?? 0,
        reviewCount: summary?.reviewCount ?? 0,
      };
    });
  }
}
