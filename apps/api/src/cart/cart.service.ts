import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CartRepository } from './cart.repository.js';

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
  constructor(private readonly cartRepository: CartRepository) {}

  async getCart(userId: number) {
    const cart = await this.cartRepository.findCartWithItems(userId);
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

    const variant = await this.cartRepository.findVariantWithProduct(variantId);
    if (!variant || !variant.product.isActive) {
      throw new NotFoundException('Product variant not found');
    }

    const cart = await this.cartRepository.upsertCart(userId);
    const existingItem = await this.cartRepository.findCartItem(cart.id, variantId);

    const nextQuantity = (existingItem?.quantity ?? 0) + quantity;
    if (nextQuantity > variant.stock) {
      throw new BadRequestException(
        `Only ${variant.stock} unit(s) available for ${variant.product.name} (${variant.name})`,
      );
    }

    await this.cartRepository.upsertCartItem(cart.id, variantId, nextQuantity);
    return this.getCart(userId);
  }

  async updateItemQuantity(userId: number, variantId: number, dto: UpdateCartItemDto) {
    const quantity = Number(dto?.quantity);
    if (!Number.isInteger(quantity)) {
      throw new BadRequestException('Quantity must be an integer');
    }

    const cart = await this.cartRepository.findCartByUserId(userId);
    if (!cart) {
      throw new NotFoundException('Cart not found');
    }

    if (quantity <= 0) {
      await this.cartRepository.deleteCartItemByVariant(cart.id, variantId);
      return this.getCart(userId);
    }

    const variant = await this.cartRepository.findVariantWithProduct(variantId);
    if (!variant || !variant.product.isActive) {
      throw new NotFoundException('Product variant not found');
    }

    if (quantity > variant.stock) {
      throw new BadRequestException(
        `Only ${variant.stock} unit(s) available for ${variant.product.name} (${variant.name})`,
      );
    }

    const existing = await this.cartRepository.findCartItem(cart.id, variantId);
    if (!existing) {
      throw new NotFoundException('Item not in cart');
    }

    await this.cartRepository.updateCartItemQuantity(existing.id, quantity);
    return this.getCart(userId);
  }

  async removeItem(userId: number, variantId: number) {
    const cart = await this.cartRepository.findCartByUserId(userId);
    if (cart) {
      await this.cartRepository.deleteCartItemByVariant(cart.id, variantId);
    }
    return this.getCart(userId);
  }

  async mergeGuestCart(userId: number, dto: MergeCartDto) {
    const items = Array.isArray(dto?.items) ? dto.items : [];
    if (items.length === 0) {
      return this.getCart(userId);
    }

    const cart = await this.cartRepository.upsertCart(userId);

    for (const entry of items) {
      if (!entry || typeof entry !== 'object') {
        continue;
      }
      const variantId = Number(entry.variantId);
      const qty = Number(entry.quantity);
      if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isInteger(qty) || qty <= 0) {
        continue;
      }

      const variant = await this.cartRepository.findVariantWithProduct(variantId);
      if (!variant || !variant.product.isActive || variant.stock <= 0) {
        continue;
      }

      const existing = await this.cartRepository.findCartItem(cart.id, variantId);
      const cappedQuantity = Math.min(variant.stock, (existing?.quantity ?? 0) + qty);
      await this.cartRepository.upsertCartItem(cart.id, variantId, cappedQuantity);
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
