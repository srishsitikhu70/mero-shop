import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../generated/prisma/enums.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PayBridgePaymentStrategy } from './payment/paybridge-payment.strategy.js';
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

export interface GuestCheckoutItemDto {
  variantId: number;
  quantity: number;
}

export interface GuestCheckoutDto {
  items: GuestCheckoutItemDto[];
  shippingAddress: ShippingAddressInput;
  deliveryNotes?: string;
  paymentMethod?: PaymentMethod;
}

interface CheckoutLineItem {
  variantId: number;
  quantity: number;
  variant: {
    sku: string;
    name: string;
    price: Prisma.Decimal | string | number;
    product: {
      name: string;
      isActive: boolean;
    };
  };
}

const FREE_SHIPPING_THRESHOLD = 100;
const FLAT_SHIPPING_FEE = 5;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentRegistry: PaymentStrategyRegistry,
    @Optional() private readonly payBridgeStrategy?: PayBridgePaymentStrategy,
  ) {}

  async checkout(userId: number, dto: CheckoutDto) {
    const requestedMethod = dto?.paymentMethod ?? PaymentMethod.COD;
    if (requestedMethod === PaymentMethod.PAYBRIDGE) {
      this.payBridgeStrategy?.assertConfigured?.();
    }

    const { order, resolvedAddress, cartId, cartItemsSnapshot } = await this.prisma.$transaction(
      async (tx) => {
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

        const addr = await this.resolveShippingAddress(tx, userId, dto);
        const created = await this.createOrderFromItems(tx, {
          userId,
          items: cart.items,
          shippingAddress: addr,
          deliveryNotes: dto?.deliveryNotes,
          paymentMethod: requestedMethod,
        });

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

        return {
          order: created,
          resolvedAddress: addr,
          cartId: cart.id,
          cartItemsSnapshot: cart.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        };
      },
    );

    return this.attachCheckoutSessionIfNeeded(
      order,
      requestedMethod,
      resolvedAddress,
      { cartId, cartItemsSnapshot },
    );
  }

  async guestCheckout(dto: GuestCheckoutDto) {
    if (!Array.isArray(dto?.items) || dto.items.length === 0) {
      throw new BadRequestException('Your cart is empty');
    }

    const mergedQuantities = new Map<number, number>();
    for (const item of dto.items) {
      const variantId = Number(item?.variantId);
      const quantity = Number(item?.quantity);
      if (!Number.isInteger(variantId) || variantId <= 0) {
        throw new BadRequestException('Invalid product variant');
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new BadRequestException('Quantity must be a positive integer');
      }
      mergedQuantities.set(variantId, (mergedQuantities.get(variantId) ?? 0) + quantity);
    }

    const resolvedAddress = this.validateShippingAddress(dto?.shippingAddress);
    const requestedMethod = dto?.paymentMethod ?? PaymentMethod.COD;
    if (requestedMethod === PaymentMethod.PAYBRIDGE) {
      this.payBridgeStrategy?.assertConfigured?.();
    }

    const order = await this.prisma.$transaction(async (tx) => {
      const variantIds = Array.from(mergedQuantities.keys());
      const variants = await tx.productVariant.findMany({
        where: { id: { in: variantIds } },
        include: { product: true },
      });

      const variantMap = new Map(variants.map((v) => [v.id, v]));
      const lineItems: CheckoutLineItem[] = [];

      for (const [variantId, quantity] of mergedQuantities.entries()) {
        const variant = variantMap.get(variantId);
        if (!variant) {
          throw new BadRequestException('One or more items in your cart no longer exist');
        }
        lineItems.push({ variantId, quantity, variant });
      }

      return this.createOrderFromItems(tx, {
        userId: null,
        items: lineItems,
        shippingAddress: resolvedAddress,
        deliveryNotes: dto?.deliveryNotes,
        paymentMethod: requestedMethod,
      });
    });

    return this.attachCheckoutSessionIfNeeded(order, requestedMethod, resolvedAddress);
  }

  async verifyPayBridgePayment(orderId: number, sessionId?: string) {
    if (!this.payBridgeStrategy) {
      throw new BadRequestException('PayBridge payment strategy is not available');
    }

    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new BadRequestException('Valid orderId is required');
    }

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.paymentMethod !== PaymentMethod.PAYBRIDGE) {
      throw new BadRequestException('Order does not use PayBridge payment');
    }
    if (order.orderStatus === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot verify payment for a cancelled order');
    }
    if (order.paymentStatus === PaymentStatus.PAID) {
      return this.formatVerificationResponse(order);
    }

    const suppliedSessionId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (suppliedSessionId && order.paymentSessionId && suppliedSessionId !== order.paymentSessionId) {
      throw new BadRequestException('PayBridge session does not match this order');
    }

    const resolvedSessionId = order.paymentSessionId || suppliedSessionId;
    if (!resolvedSessionId) {
      throw new BadRequestException('Missing PayBridge session ID');
    }

    const session = await this.payBridgeStrategy.retrieveSession(resolvedSessionId);
    if (session.status !== 'success') {
      throw new BadRequestException(`Payment not completed (status: ${session.status})`);
    }

    const metadataOrderId = (session as { metadata?: Record<string, unknown> }).metadata?.orderId;
    if (
      (typeof metadataOrderId === 'string' || typeof metadataOrderId === 'number') &&
      String(metadataOrderId) !== String(order.id)
    ) {
      throw new BadRequestException('PayBridge session does not belong to this order');
    }

    const expectedAmountPaisa = Math.round(Number(order.total) * 100);
    if (session.amount !== expectedAmountPaisa) {
      throw new BadRequestException('Payment amount mismatch');
    }

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentSessionId: resolvedSessionId,
        orderStatus:
          order.orderStatus === OrderStatus.PENDING ? OrderStatus.CONFIRMED : order.orderStatus,
      },
      include: { items: true },
    });

    return this.formatVerificationResponse(updated);
  }

  private formatVerificationResponse(order: {
    id: number;
    orderNumber: string;
    userId: number | null;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    orderStatus: OrderStatus;
    total: Prisma.Decimal | string | number;
  }) {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      total: order.total,
      isGuest: order.userId === null,
    };
  }

  private async attachCheckoutSessionIfNeeded<
    T extends {
      id: number;
      orderNumber: string;
      total: unknown;
      items?: Array<{ variantId: number; quantity: number }>;
    },
  >(
    order: T,
    method: PaymentMethod,
    shippingAddress: ShippingAddressInput,
    cartRestore?: { cartId: number; cartItemsSnapshot: Array<{ variantId: number; quantity: number }> },
  ) {
    if (method !== PaymentMethod.PAYBRIDGE || !this.payBridgeStrategy) {
      return order;
    }

    let session: { sessionId: string; checkoutUrl: string };
    try {
      session = await this.payBridgeStrategy.createCheckoutSession({
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalNpr: Number(order.total),
        shippingAddress,
      });
    } catch (err) {
      await this.rollbackFailedPayBridgeOrder(order.id, order.items ?? [], cartRestore);
      throw err;
    }

    await this.prisma.order.update({
      where: { id: order.id },
      data: { paymentSessionId: session.sessionId },
    });

    return {
      ...order,
      paymentSessionId: session.sessionId,
      checkoutUrl: session.checkoutUrl,
    };
  }

  private async rollbackFailedPayBridgeOrder(
    orderId: number,
    items: Array<{ variantId: number; quantity: number }>,
    cartRestore?: { cartId: number; cartItemsSnapshot: Array<{ variantId: number; quantity: number }> },
  ) {
    await this.prisma.$transaction(async (tx) => {
      for (const item of items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
      await tx.order.delete({ where: { id: orderId } });
      if (cartRestore && cartRestore.cartItemsSnapshot.length > 0) {
        for (const item of cartRestore.cartItemsSnapshot) {
          await tx.cartItem.upsert({
            where: {
              cartId_variantId: {
                cartId: cartRestore.cartId,
                variantId: item.variantId,
              },
            },
            update: { quantity: { increment: item.quantity } },
            create: {
              cartId: cartRestore.cartId,
              variantId: item.variantId,
              quantity: item.quantity,
            },
          });
        }
      }
    });
  }

  private async createOrderFromItems(
    tx: Prisma.TransactionClient,
    params: {
      userId: number | null;
      items: CheckoutLineItem[];
      shippingAddress: ShippingAddressInput;
      deliveryNotes?: string;
      paymentMethod: PaymentMethod;
    },
  ) {
    const paymentStrategy = this.paymentRegistry.getStrategy(params.paymentMethod);

    let subtotal = 0;
    const orderItemsData: Array<{
      variantId: number;
      productName: string;
      variantName: string;
      sku: string;
      unitPrice: string;
      quantity: number;
    }> = [];

    for (const item of params.items) {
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
    const orderNumber = `XC-${Date.now().toString(36).toUpperCase()}-${randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    return tx.order.create({
      data: {
        orderNumber,
        userId: params.userId,
        paymentMethod: paymentResult.paymentMethod,
        paymentStatus: paymentResult.paymentStatus,
        orderStatus: OrderStatus.PENDING,
        subtotal: subtotal.toFixed(2),
        shippingFee: shippingFee.toFixed(2),
        total: total.toFixed(2),
        shippingAddress: params.shippingAddress as unknown as Prisma.InputJsonValue,
        deliveryNotes: params.deliveryNotes?.trim() || null,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
      },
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

      const claimed = await tx.order.updateMany({
        where: {
          id: orderId,
          userId,
          orderStatus: OrderStatus.PENDING,
        },
        data: {
          orderStatus: OrderStatus.CANCELLED,
          ...(order.paymentStatus !== PaymentStatus.PAID
            ? { paymentStatus: PaymentStatus.FAILED }
            : {}),
        },
      });

      if (claimed.count === 0) {
        throw new BadRequestException('Only PENDING orders can be cancelled');
      }

      for (const item of order.items) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      }

      return tx.order.findUnique({
        where: { id: orderId },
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

    return this.validateShippingAddress(dto?.shippingAddress);
  }

  private validateShippingAddress(addr?: ShippingAddressInput): ShippingAddressInput {
    const requireField = (val: unknown): string => {
      if (typeof val !== 'string' || val.trim().length === 0) {
        throw new BadRequestException('Shipping address details are required');
      }
      return val.trim();
    };

    if (!addr || typeof addr !== 'object') {
      throw new BadRequestException('Shipping address details are required');
    }

    const country =
      typeof addr.country === 'string' && addr.country.trim().length > 0
        ? addr.country.trim()
        : 'Nepal';

    return {
      fullName: requireField(addr.fullName),
      phone: requireField(addr.phone),
      street: requireField(addr.street),
      city: requireField(addr.city),
      state: requireField(addr.state),
      postalCode: requireField(addr.postalCode),
      country,
    };
  }
}
