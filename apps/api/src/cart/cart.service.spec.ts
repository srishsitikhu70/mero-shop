import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartService } from './cart.service.js';

describe('CartService', () => {
  let service: CartService;
  let prisma: {
    cart: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
    };
    cartItem: {
      findUnique: ReturnType<typeof vi.fn>;
      upsert: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      deleteMany: ReturnType<typeof vi.fn>;
    };
    productVariant: {
      findUnique: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      cart: {
        findUnique: vi.fn().mockResolvedValue({ id: 1, items: [] }),
        upsert: vi.fn().mockResolvedValue({ id: 1 }),
      },
      cartItem: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({ id: 1 }),
        update: vi.fn(),
        deleteMany: vi.fn(),
      },
      productVariant: {
        findUnique: vi.fn(),
      },
    };
    service = new CartService(prisma as never);
  });

  it('rejects adding quantity exceeding available variant stock', async () => {
    prisma.productVariant.findUnique.mockResolvedValue({
      id: 5,
      name: 'Black',
      stock: 2,
      product: { id: 1, name: 'Headphones', isActive: true },
    });

    await expect(service.addItem(1, { variantId: 5, quantity: 3 })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('caps merged guest cart quantities at variant stock', async () => {
    prisma.productVariant.findUnique.mockResolvedValue({
      id: 5,
      name: 'Black',
      stock: 4,
      product: { id: 1, name: 'Headphones', isActive: true },
    });
    prisma.cartItem.findUnique.mockResolvedValue({ id: 1, quantity: 2 });

    await service.mergeGuestCart(1, { items: [{ variantId: 5, quantity: 5 }] });

    expect(prisma.cartItem.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { quantity: 4 },
      }),
    );
  });
});
