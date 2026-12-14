import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CatalogService } from './catalog.service.js';

describe('CatalogService', () => {
  let service: CatalogService;
  let prisma: {
    category: { findMany: ReturnType<typeof vi.fn> };
    product: {
      findMany: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      category: { findMany: vi.fn().mockResolvedValue([]) },
      product: {
        findMany: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findFirst: vi.fn(),
      },
    };
    service = new CatalogService(prisma as never);
  });

  it('filters by category, search term, and sorts by price_asc', async () => {
    prisma.product.findMany.mockResolvedValue([{ id: 1, name: 'Keyboard' }]);
    prisma.product.count.mockResolvedValue(1);

    const res = await service.listProducts({
      page: 1,
      limit: 8,
      category: 'electronics',
      search: 'keyboard',
      sort: 'price_asc',
    });

    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: { basePrice: 'asc' },
        take: 8,
        skip: 0,
      }),
    );
    expect(res.total).toBe(1);
    expect(res.totalPages).toBe(1);
  });

  it('throws NotFoundException when product slug does not exist', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(service.getProductBySlug('missing-slug')).rejects.toThrow(NotFoundException);
  });
});
