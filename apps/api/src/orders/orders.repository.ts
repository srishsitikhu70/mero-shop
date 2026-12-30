import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { OrderStatus, PaymentMethod, PaymentStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  runTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  findCartWithItems(tx: Prisma.TransactionClient, userId: number) {
    return tx.cart.findUnique({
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
  }

  clearCartItems(tx: Prisma.TransactionClient, cartId: number) {
    return tx.cartItem.deleteMany({ where: { cartId } });
  }

  findVariantsWithProduct(tx: Prisma.TransactionClient, variantIds: number[]) {
    return tx.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: { product: true },
    });
  }

  decrementVariantStock(tx: Prisma.TransactionClient, variantId: number, quantity: number) {
    return tx.productVariant.updateMany({
      where: {
        id: variantId,
        stock: { gte: quantity },
      },
      data: {
        stock: { decrement: quantity },
      },
    });
  }

  incrementVariantStock(tx: Prisma.TransactionClient, variantId: number, quantity: number) {
    return tx.productVariant.update({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
  }

  findAddressById(tx: Prisma.TransactionClient, addressId: number) {
    return tx.address.findUnique({ where: { id: addressId } });
  }

  createOrder(
    tx: Prisma.TransactionClient,
    data: {
      orderNumber: string;
      userId: number | null;
      paymentMethod: PaymentMethod;
      paymentStatus: PaymentStatus;
      orderStatus: OrderStatus;
      subtotal: string;
      discountAmount?: string;
      voucherCode?: string | null;
      shippingFee: string;
      total: string;
      shippingAddress: Prisma.InputJsonValue;
      deliveryNotes: string | null;
      items: Array<{
        variantId: number;
        productName: string;
        variantName: string;
        sku: string;
        unitPrice: string;
        quantity: number;
      }>;
    },
  ) {
    return tx.order.create({
      data: {
        orderNumber: data.orderNumber,
        userId: data.userId,
        paymentMethod: data.paymentMethod,
        paymentStatus: data.paymentStatus,
        orderStatus: data.orderStatus,
        subtotal: data.subtotal,
        discountAmount: data.discountAmount ?? '0.00',
        voucherCode: data.voucherCode ?? null,
        shippingFee: data.shippingFee,
        total: data.total,
        shippingAddress: data.shippingAddress,
        deliveryNotes: data.deliveryNotes,
        items: {
          create: data.items,
        },
      },
      include: {
        items: true,
      },
    });
  }

  findOrderWithItems(orderId: number, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
  }

  findOrderByOrderNumber(orderNumber: string) {
    return this.prisma.order.findUnique({
      where: { orderNumber },
      include: { items: true },
    });
  }

  findOrdersByUserId(userId: number) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
    });
  }

  updateOrder(
    orderId: number,
    data: {
      paymentStatus?: PaymentStatus;
      paymentSessionId?: string;
      orderStatus?: OrderStatus;
    },
  ) {
    return this.prisma.order.update({
      where: { id: orderId },
      data,
      include: { items: true },
    });
  }

  updateOrderPaymentSession(orderId: number, sessionId: string) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { paymentSessionId: sessionId },
    });
  }

  claimOrderForCancellation(
    tx: Prisma.TransactionClient,
    orderId: number,
    userId: number,
    cancelledStatus: OrderStatus,
    pendingStatus: OrderStatus,
    failedPaymentStatus?: PaymentStatus,
  ) {
    return tx.order.updateMany({
      where: {
        id: orderId,
        userId,
        orderStatus: pendingStatus,
      },
      data: {
        orderStatus: cancelledStatus,
        ...(failedPaymentStatus ? { paymentStatus: failedPaymentStatus } : {}),
      },
    });
  }

  rollbackFailedPayBridgeOrder(
    orderId: number,
    items: Array<{ variantId: number; quantity: number }>,
    cartRestore?: { cartId: number; cartItemsSnapshot: Array<{ variantId: number; quantity: number }> },
  ) {
    return this.prisma.$transaction(async (tx) => {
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
}
