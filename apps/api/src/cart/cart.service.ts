import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AddCartItemDto {
  variantId: number;
  quantity: number;
}

export interface UpdateCartItemDto {
  quantity: number;
}

export interface MergeCartDto {
  items: AddCartItemDto[];
}

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(userId: number) {
    const cart = await this.prisma.cart.findUnique({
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

    if (!cart) {
      return { id: null, items: [], subtotal: '0.00', itemCount: 0 };
    }

    return this.formatCart(cart);
  }

  async addItem(userId: number, dto: AddCartItemDto) {
    const variantId = Number(dto?.variantId);
    const quantity = Number(dto?.quantity);

    if (!Number.isInteger(variantId) || variantId <= 0) {
      throw new BadRequestException('Valid variantId is required');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new BadRequestException('Quantity must be at least 1');
    }

    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant || !variant.product.isActive) {
      throw new NotFoundException('Product variant not found');
    }

    const cart = await this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    const existingItem = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });

    const nextQuantity = (existingItem?.quantity ?? 0) + quantity;
    if (nextQuantity > variant.stock) {
      throw new BadRequestException(
        `Only ${variant.stock} unit(s) available for ${variant.product.name} (${variant.name})`,
      );
    }

    await this.prisma.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
      update: { quantity: nextQuantity },
      create: { cartId: cart.id, variantId, quantity: nextQuantity },
    });

    return this.getCart(userId);
  }

  async updateItemQuantity(userId: number, variantId: number, dto: UpdateCartItemDto) {
    const quantity = Number(dto?.quantity);
    if (!Number.isInteger(quantity)) {
      throw new BadRequestException('Quantity must be an integer');
    }

    const cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (!cart) {
      throw new NotFoundException('Cart not found');
    }

    if (quantity <= 0) {
      await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id, variantId },
      });
      return this.getCart(userId);
    }

    const variant = await this.prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });
    if (!variant || !variant.product.isActive) {
      throw new NotFoundException('Product variant not found');
    }

    if (quantity > variant.stock) {
      throw new BadRequestException(
        `Only ${variant.stock} unit(s) available for ${variant.product.name} (${variant.name})`,
      );
    }

    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });
    if (!existing) {
      throw new NotFoundException('Item not in cart');
    }

    await this.prisma.cartItem.update({
      where: { id: existing.id },
      data: { quantity },
    });

    return this.getCart(userId);
  }

  async removeItem(userId: number, variantId: number) {
    const cart = await this.prisma.cart.findUnique({ where: { userId } });
    if (cart) {
      await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id, variantId },
      });
    }
    return this.getCart(userId);
  }

  async mergeGuestCart(userId: number, dto: MergeCartDto) {
    const items = Array.isArray(dto?.items) ? dto.items : [];
    if (items.length === 0) {
      return this.getCart(userId);
    }

    const cart = await this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });

    for (const entry of items) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const variantId = Number(entry.variantId);
      const qty = Number(entry.quantity);
      if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isInteger(qty) || qty <= 0) {
        continue;
      }

      const variant = await this.prisma.productVariant.findUnique({
        where: { id: variantId },
        include: { product: true },
      });
      if (!variant || !variant.product.isActive || variant.stock <= 0) {
        continue;
      }

      const existing = await this.prisma.cartItem.findUnique({
        where: { cartId_variantId: { cartId: cart.id, variantId } },
      });

      const cappedQuantity = Math.min(variant.stock, (existing?.quantity ?? 0) + qty);
      await this.prisma.cartItem.upsert({
        where: { cartId_variantId: { cartId: cart.id, variantId } },
        update: { quantity: cappedQuantity },
        create: { cartId: cart.id, variantId, quantity: cappedQuantity },
      });
    }

    return this.getCart(userId);
  }

  private formatCart(cart: {
    id: number;
    items: Array<{
      id: number;
      variantId: number;
      quantity: number;
      variant: {
        id: number;
        sku: string;
        name: string;
        ImageUrl?: string | null;
        price: { toString(): string } | number;
        stock: number;
        product: {
          id: number;
          name: string;
          slug: string;
          images: string[];
          isActive?: boolean;
        };
      };
    }>;
  }) {
    let subtotal = 0;
    let itemCount = 0;

    const activeItems = cart.items.filter((item) => item.variant.product.isActive !== false);
    const formattedItems = activeItems.map((item) => {
      const unitPrice = Number(item.variant.price);
      subtotal += unitPrice * item.quantity;
      itemCount += item.quantity;
      const productImage = item.variant.product.images.find((url) => url.trim().length > 0) ?? null;
      const variantImage = item.variant.ImageUrl?.trim() || null;
      return {
        id: item.id,
        variantId: item.variantId,
        quantity: item.quantity,
        productId: item.variant.product.id,
        productName: item.variant.product.name,
        productSlug: item.variant.product.slug,
        image: variantImage ?? productImage,
        variantName: item.variant.name,
        sku: item.variant.sku,
        price: unitPrice.toFixed(2),
        stock: item.variant.stock,
      };
    });

    return {
      id: cart.id,
      items: formattedItems,
      subtotal: subtotal.toFixed(2),
      itemCount,
    };
  }
}
