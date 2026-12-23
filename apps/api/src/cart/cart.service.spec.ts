import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CartService } from './cart.service.js';

describe('CartService', () => {
  let service: CartService;
  let cartRepository: {
    findCartWithItems: ReturnType<typeof vi.fn>;
    findCartByUserId: ReturnType<typeof vi.fn>;
    upsertCart: ReturnType<typeof vi.fn>;
    findVariantWithProduct: ReturnType<typeof vi.fn>;
    findCartItem: ReturnType<typeof vi.fn>;
    upsertCartItem: ReturnType<typeof vi.fn>;
    updateCartItemQuantity: ReturnType<typeof vi.fn>;
    deleteCartItemByVariant: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    cartRepository = {
      findCartWithItems: vi.fn().mockResolvedValue({ id: 1, items: [] }),
      findCartByUserId: vi.fn().mockResolvedValue({ id: 1 }),
      upsertCart: vi.fn().mockResolvedValue({ id: 1 }),
      findVariantWithProduct: vi.fn(),
      findCartItem: vi.fn().mockResolvedValue(null),
      upsertCartItem: vi.fn().mockResolvedValue({ id: 1 }),
      updateCartItemQuantity: vi.fn(),
      deleteCartItemByVariant: vi.fn(),
    };
    service = new CartService(cartRepository as never);
  });

  it('rejects adding quantity exceeding available variant stock', async () => {
    cartRepository.findVariantWithProduct.mockResolvedValue({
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
    cartRepository.findVariantWithProduct.mockResolvedValue({
      id: 5,
      name: 'Black',
      stock: 4,
      product: { id: 1, name: 'Headphones', isActive: true },
    });
    cartRepository.findCartItem.mockResolvedValue({ id: 1, quantity: 2 });

    await service.mergeGuestCart(1, { items: [{ variantId: 5, quantity: 5 }] });

    expect(cartRepository.upsertCartItem).toHaveBeenCalledWith(1, 5, 4);
  });
});
