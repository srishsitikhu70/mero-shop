import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { SearchService } from '../search/search.service.js';
import { CatalogRepository } from './catalog.repository.js';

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
    private readonly catalogRepository: CatalogRepository,
    @Optional() private readonly searchService?: SearchService,
  ) {}

  listCategories() {
    return this.catalogRepository.findCategoriesWithActiveCount();
  }

  async listProducts(query: ListProductsQuery) {
    const rawPage = Number(query.page);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const rawLimit = Number(query.limit);
    const limit =
      Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(50, Math.floor(rawLimit)) : 12;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      isActive: true,
    };

    if (query.featured) {
      where.isFeatured = true;
    }

    if (query.flashSale) {
      where.isFlashSale = true;
      where.flashSaleEndsAt = { gt: new Date() };
    }

    if (query.category && query.category.trim().length > 0) {
      const slugs = query.category
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (slugs.length === 1) {
        where.category = { slug: slugs[0] };
      } else if (slugs.length > 1) {
        where.category = { slug: { in: slugs } };
      }
    }

    const minPrice =
      query.minPrice !== undefined && Number.isFinite(query.minPrice) && query.minPrice >= 0
        ? query.minPrice
        : undefined;
    const maxPrice =
      query.maxPrice !== undefined && Number.isFinite(query.maxPrice) && query.maxPrice >= 0
        ? query.maxPrice
        : undefined;
    const minRating =
      query.minRating !== undefined &&
      Number.isFinite(query.minRating) &&
      query.minRating >= 1 &&
      query.minRating <= 5
        ? query.minRating
        : undefined;

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.basePrice = {
        ...(minPrice !== undefined ? { gte: minPrice } : {}),
        ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
      };
    }

    if (minRating !== undefined) {
      const ratedGroups = await this.catalogRepository.findProductIdsByMinRating(minRating);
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
          featured: query.featured,
          flashSale: query.flashSale,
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

          const matched = await this.catalogRepository.findProductsByIds(esResult.ids, {
            featured: query.featured,
            flashSale: query.flashSale,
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

    const [items, total, maxProductPrice] = await Promise.all([
      this.catalogRepository.findProducts(where, orderBy, skip, limit),
      this.catalogRepository.countProducts(where),
      this.catalogRepository.findMaxActivePrice(),
    ]);

    return {
      items: await this.attachRatingSummaries(items),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      maxProductPrice,
    };
  }

  async getProductBySlug(slug: string) {
    const product = await this.catalogRepository.findActiveProductBySlug(slug);
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const [withRating] = await this.attachRatingSummaries([product]);
    return withRating;
  }

  private async attachRatingSummaries<T extends { id: number }>(
    products: T[],
  ): Promise<Array<T & { averageRating: number; reviewCount: number }>> {
    if (products.length === 0) {
      return products.map((p) => ({ ...p, averageRating: 0, reviewCount: 0 }));
    }

    const stats = await this.catalogRepository.getReviewStatsByProductIds(
      products.map((p) => p.id),
    );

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
