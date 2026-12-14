import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PaymentStrategyRegistry } from './payment/payment-strategy.registry.js';

export interface ShippingAddressInput {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

export interface CheckoutDto {
  addressId?: number;
  shippingAddress?: ShippingAddressInput;
  deliveryNotes?: string;
  paymentMethod?: PaymentMethod;
}

const FREE_SHIPPING_THRESHOLD = 100;
const FLAT_SHIPPING_FEE = 5;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentRegistry: PaymentStrategyRegistry,
  ) {}

  async checkout(userId: number, dto: CheckoutDto) {
    const requestedMethod = dto?.paymentMethod ?? PaymentMethod.COD;
    const paymentStrategy = this.paymentRegistry.getStrategy(requestedMethod);

    return this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: {
              variant: {
                include: { product: true },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestException('Your cart is empty');
      }

      const resolvedAddress = await this.resolveShippingAddress(tx, userId, dto);

      let subtotal = 0;
      const orderItemsData: Array<{
        variantId: number;
        productName: string;
        variantName: string;
        sku: string;
        unitPrice: string;
        quantity: number;
      }> = [];

      for (const item of cart.items) {
        if (!item.variant.product.isActive) {
          throw new BadRequestException(`${item.variant.product.name} is no longer available`);
        }

        const updated = await tx.productVariant.updateMany({
          where: {
            id: item.variantId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (updated.count === 0) {
          throw new BadRequestException(
            `Insufficient stock for ${item.variant.product.name} (${item.variant.name})`,
          );
        }

        const unitPrice = Number(item.variant.price);
        subtotal += unitPrice * item.quantity;

        orderItemsData.push({
          variantId: item.variantId,
          productName: item.variant.product.name,
          variantName: item.variant.name,
          sku: item.variant.sku,
          unitPrice: unitPrice.toFixed(2),
          quantity: item.quantity,
        });
      }

      const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
      const total = subtotal + shippingFee;
      const paymentResult = paymentStrategy.initiate(total);
      const orderNumber = `XC-${Date.now().toString(36).toUpperCase()}-${Math.floor(
        100 + Math.random() * 900,
      )}`;

      const order = await tx.order.create({
        data: {
          orderNumber,
          userId,
          paymentMethod: paymentResult.paymentMethod,
          paymentStatus: paymentResult.paymentStatus,
          orderStatus: OrderStatus.PENDING,
          subtotal: subtotal.toFixed(2),
          shippingFee: shippingFee.toFixed(2),
          total: total.toFixed(2),
          shippingAddress: resolvedAddress as unknown as Prisma.InputJsonValue,
          deliveryNotes: dto?.deliveryNotes?.trim() || null,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          items: true,
        },
      });

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return order;
    });
  }

  listMyOrders(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
  }

  async getMyOrder(userId: number, orderId: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.userId !== userId) {
      throw new ForbiddenException('You do not have access to this order');
    }
    return order;
  }

  async cancelOrder(userId: number, orderId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }
      if (order.userId !== userId) {
        throw new ForbiddenException('You do not have access to this order');
      }
      if (order.orderStatus !== OrderStatus.PENDING) {
        throw new BadRequestException('Only PENDING orders can be cancelled');
      }

      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }

      return tx.order.update({
        where: { id: orderId },
        data: {
          orderStatus: OrderStatus.CANCELLED,
          paymentStatus: PaymentStatus.FAILED,
        },
        include: { items: true },
      });
    });
  }

  private async resolveShippingAddress(
    tx: Prisma.TransactionClient,
    userId: number,
    dto: CheckoutDto,
  ): Promise<ShippingAddressInput> {
    if (dto?.addressId) {
      const saved = await tx.address.findUnique({ where: { id: Number(dto.addressId) } });
      if (!saved || saved.userId !== userId) {
        throw new BadRequestException('Invalid shipping address selected');
      }
      return {
        fullName: saved.fullName,
        phone: saved.phone,
        street: saved.street,
        city: saved.city,
        state: saved.state,
        postalCode: saved.postalCode,
        country: saved.country,
      };
    }

    const addr = dto?.shippingAddress;
    if (
      !addr ||
      !addr.fullName?.trim() ||
      !addr.phone?.trim() ||
      !addr.street?.trim() ||
      !addr.city?.trim() ||
      !addr.state?.trim() ||
      !addr.postalCode?.trim()
    ) {
      throw new BadRequestException('Shipping address details are required');
    }

    return {
      fullName: addr.fullName.trim(),
      phone: addr.phone.trim(),
      street: addr.street.trim(),
      city: addr.city.trim(),
      state: addr.state.trim(),
      postalCode: addr.postalCode.trim(),
      country: addr.country?.trim() || 'Nepal',
    };
  }
}
