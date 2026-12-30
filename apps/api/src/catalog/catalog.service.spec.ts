import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogService } from './catalog.service.js';

describe('CatalogService', () => {
  let service: CatalogService;
  let catalogRepository: {
    findCategoriesWithActiveCount: ReturnType<typeof vi.fn>;
    findProductIdsByMinRating: ReturnType<typeof vi.fn>;
    findProductsByIds: ReturnType<typeof vi.fn>;
    findProducts: ReturnType<typeof vi.fn>;
    countProducts: ReturnType<typeof vi.fn>;
    findMaxActivePrice: ReturnType<typeof vi.fn>;
    findActiveProductBySlug: ReturnType<typeof vi.fn>;
    getReviewStatsByProductIds: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    catalogRepository = {
      findCategoriesWithActiveCount: vi.fn().mockResolvedValue([]),
      findProductIdsByMinRating: vi.fn().mockResolvedValue([]),
      findProductsByIds: vi.fn().mockResolvedValue([]),
      findProducts: vi.fn().mockResolvedValue([]),
      countProducts: vi.fn().mockResolvedValue(0),
      findMaxActivePrice: vi.fn().mockResolvedValue(0),
      findActiveProductBySlug: vi.fn(),
      getReviewStatsByProductIds: vi.fn().mockResolvedValue([]),
    };
    service = new CatalogService(catalogRepository as never);
  });

  it('filters by category, search term, and sorts by price_asc', async () => {
    catalogRepository.findProducts.mockResolvedValue([{ id: 1, name: 'Keyboard' }]);
    catalogRepository.countProducts.mockResolvedValue(1);

    const res = await service.listProducts({
      page: 1,
      limit: 8,
      category: 'electronics',
      search: 'keyboard',
      sort: 'price_asc',
    });

    expect(catalogRepository.findProducts).toHaveBeenCalledWith(
      expect.anything(),
      { basePrice: 'asc' },
      0,
      8,
    );
    expect(res.total).toBe(1);
    expect(res.totalPages).toBe(1);
  });

  it('throws NotFoundException when product slug does not exist', async () => {
    catalogRepository.findActiveProductBySlug.mockResolvedValue(null);

    await expect(service.getProductBySlug('missing-slug')).rejects.toThrow(NotFoundException);
  });
});
