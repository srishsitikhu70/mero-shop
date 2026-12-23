import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class CartRepository {
  constructor(private readonly prisma: PrismaService) {}

  findCartWithItems(userId: number) {
    return this.prisma.cart.findUnique({
      where: { userId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            variant: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });
  }

  findCartByUserId(userId: number) {
    return this.prisma.cart.findUnique({ where: { userId } });
  }

  upsertCart(userId: number) {
    return this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  findVariantWithProduct(variantId: number) {
    return this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
  }

  findCartItem(cartId: number, variantId: number) {
    return this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
    });
  }

  upsertCartItem(cartId: number, variantId: number, quantity: number) {
    return this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId, variantId } },
      update: { quantity },
      create: { cartId, variantId, quantity },
    });
  }

  updateCartItemQuantity(itemId: number, quantity: number) {
    return this.prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  }

  deleteCartItemByVariant(cartId: number, variantId: number) {
    return this.prisma.cartItem.deleteMany({
      where: { cartId, variantId },
    });
  }
}
