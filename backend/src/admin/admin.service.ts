import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface CreateAdminProductDto {
  name: string;
  slug?: string;
  description: string;
  basePrice: number | string;
  categoryId: number;
  images?: string[];
  variants: Array<{
    sku: string;
    name: string;
    size?: string;
    color?: string;
    price: number | string;
    stock: number;
  }>;
}

export interface UpdateAdminProductDto {
  name?: string;
  description?: string;
  basePrice?: number | string;
  categoryId?: number;
  isActive?: boolean;
  images?: string[];
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getStats() {
    const [paidAgg, pendingCodAgg, totalOrders, lowStockVariants] = await Promise.all([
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
        where: { stock: { lte: 5 } },
        orderBy: { stock: 'asc' },
        include: {
          product: {
            select: { id: true, name: true, slug: true },
          },
        },
      }),
    ]);

    return {
      collectedRevenue: Number(paidAgg._sum.total ?? 0).toFixed(2),
      pendingCodRevenue: Number(pendingCodAgg._sum.total ?? 0).toFixed(2),
      totalOrders,
      lowStockCount: lowStockVariants.length,
      lowStockVariants,
    };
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

  async createProduct(dto: CreateAdminProductDto) {
    if (!dto?.name?.trim() || !dto?.description?.trim()) {
      throw new BadRequestException('Product name and description are required');
    }
    if (!Array.isArray(dto.variants) || dto.variants.length === 0) {
      throw new BadRequestException('At least one product variant is required');
    }

    const slug =
      dto.slug?.trim() ||
      dto.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    return this.prisma.product.create({
      data: {
        name: dto.name.trim(),
        slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
        description: dto.description.trim(),
        basePrice: Number(dto.basePrice).toFixed(2),
        categoryId: Number(dto.categoryId),
        images: dto.images ?? [],
        isActive: true,
        variants: {
          create: dto.variants.map((v) => ({
            sku: v.sku.trim(),
            name: v.name.trim(),
            size: v.size?.trim() || null,
            color: v.color?.trim() || null,
            price: Number(v.price).toFixed(2),
            stock: Math.max(0, Number(v.stock) || 0),
          })),
        },
      },
      include: {
        category: true,
        variants: true,
      },
    });
  }

  async updateProduct(id: number, dto: UpdateAdminProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    return this.prisma.product.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        description: dto.description?.trim(),
        basePrice: dto.basePrice !== undefined ? Number(dto.basePrice).toFixed(2) : undefined,
        categoryId: dto.categoryId !== undefined ? Number(dto.categoryId) : undefined,
        isActive: dto.isActive,
        images: dto.images,
      },
      include: {
        category: true,
        variants: true,
      },
    });
  }

  async updateVariantStock(variantId: number, stock: number) {
    const parsedStock = Number(stock);
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      throw new BadRequestException('Stock must be a non-negative integer');
    }

    const existing = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!existing) {
      throw new NotFoundException('Variant not found');
    }

    return this.prisma.productVariant.update({
      where: { id: variantId },
      data: { stock: parsedStock },
    });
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

  async updateOrderStatus(orderId: number, nextStatus: OrderStatus) {
    if (!Object.values(OrderStatus).includes(nextStatus)) {
      throw new BadRequestException('Invalid order status');
    }

    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const allowed = VALID_TRANSITIONS[order.orderStatus];
    if (!allowed.includes(nextStatus)) {
      throw new BadRequestException(
        `Cannot transition order from ${order.orderStatus} to ${nextStatus}`,
      );
    }

    return this.prisma.order.update({
      where: { id: orderId },
      data: { orderStatus: nextStatus },
      include: {
        user: { select: { id: true, email: true, name: true } },
        items: true,
      },
    });
  }

  async markOrderPaymentStatus(orderId: number, paymentStatus: PaymentStatus) {
    if (!Object.values(PaymentStatus).includes(paymentStatus)) {
      throw new BadRequestException('Invalid payment status');
    }

    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return this.prisma.order.update({
      where: { id: orderId },
      data: { paymentStatus },
      include: {
        user: { select: { id: true, email: true, name: true } },
        items: true,
      },
    });
  }
}
