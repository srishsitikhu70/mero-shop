import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  runTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  getDashboardData() {
    return Promise.all([
      this.prisma.order.aggregate({
        where: {
          paymentStatus: PaymentStatus.PAID,
          orderStatus: { not: OrderStatus.CANCELLED },
        },
        _sum: { total: true },
      }),
      this.prisma.order.aggregate({
        where: {
          paymentStatus: PaymentStatus.PENDING,
          orderStatus: { not: OrderStatus.CANCELLED },
        },
        _sum: { total: true },
      }),
      this.prisma.order.count(),
      this.prisma.productVariant.findMany({
        where: { stock: { lte: 5 }, product: { isActive: true } },
        orderBy: { stock: 'asc' },
        include: {
          product: {
            select: { id: true, name: true, slug: true },
          },
        },
      }),
      this.prisma.order.findMany({
        select: {
          orderStatus: true,
          paymentStatus: true,
          total: true,
          createdAt: true,
        },
      }),
    ]);
  }

  listProducts() {
    return this.prisma.product.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        variants: { orderBy: { id: 'asc' } },
      },
    });
  }

  findProductById(id: number) {
    return this.prisma.product.findUnique({ where: { id } });
  }

  createProduct(data: Prisma.ProductUncheckedCreateInput) {
    return this.prisma.product.create({
      data,
      include: {
        category: true,
        variants: true,
      },
    });
  }

  updateProduct(id: number, data: Prisma.ProductUncheckedUpdateInput) {
    return this.prisma.product.update({
      where: { id },
      data,
      include: {
        category: true,
        variants: true,
      },
    });
  }

  deleteProduct(id: number) {
    return this.prisma.product.delete({ where: { id } });
  }

  findVariantById(variantId: number) {
    return this.prisma.productVariant.findUnique({ where: { id: variantId } });
  }

  updateVariantStock(variantId: number, stock: number) {
    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: { stock },
    });
  }

  createVariant(data: Prisma.ProductVariantUncheckedCreateInput) {
    return this.prisma.productVariant.create({ data });
  }

  findCategoryById(id: number) {
    return this.prisma.category.findUnique({ where: { id } });
  }

  findCategoryWithProductCount(id: number) {
    return this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
  }

  createCategory(data: Prisma.CategoryCreateInput) {
    return this.prisma.category.create({
      data,
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  updateCategory(id: number, data: Prisma.CategoryUpdateInput) {
    return this.prisma.category.update({
      where: { id },
      data,
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  deleteCategory(id: number) {
    return this.prisma.category.delete({ where: { id } });
  }

  listOrders() {
    return this.prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, email: true, name: true } },
        items: true,
      },
    });
  }

  findOrderById(orderId: number) {
    return this.prisma.order.findUnique({ where: { id: orderId } });
  }

  findOrderWithItems(orderId: number, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
  }

  findOrderWithUserAndItems(orderId: number, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { id: true, email: true, name: true } },
        items: true,
      },
    });
  }

  claimOrderStatus(
    tx: Prisma.TransactionClient,
    orderId: number,
    currentStatus: OrderStatus,
    nextStatus: OrderStatus,
    markPaymentFailed: boolean,
  ) {
    return tx.order.updateMany({
      where: { id: orderId, orderStatus: currentStatus },
      data: {
        orderStatus: nextStatus,
        ...(markPaymentFailed ? { paymentStatus: PaymentStatus.FAILED } : {}),
      },
    });
  }

  incrementVariantStock(tx: Prisma.TransactionClient, variantId: number, quantity: number) {
    return tx.productVariant.update({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
  }

  updateOrderPaymentStatus(orderId: number, paymentStatus: PaymentStatus) {
    return this.prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus },
      include: {
        user: { select: { id: true, email: true, name: true } },
        items: true,
      },
    });
  }

  deleteOrder(orderId: number, tx?: Prisma.TransactionClient) {
    const client = tx ?? this.prisma;
    return client.order.delete({ where: { id: orderId } });
  }
}
