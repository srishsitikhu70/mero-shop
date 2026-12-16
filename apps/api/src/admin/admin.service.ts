import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SearchService } from '../search/search.service.js';

export interface CreateAdminProductDto {
  name: string;
  slug?: string;
  description: string;
  basePrice: number | string;
  categoryId: number;
  images?: string[];
  isFeatured?: boolean;
  isFlashSale?: boolean;
  variants: Array<{
    sku: string;
    name: string;
    size?: string;
    color?: string;
    imageUrl?: string;
    ImageUrl?: string;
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
  isFeatured?: boolean;
  isFlashSale?: boolean;
  images?: string[];
}

export interface CreateAdminCategoryDto {
  name: string;
  description?: string;
  imageUrl?: string;
}

export interface UpdateAdminCategoryDto {
  name?: string;
  description?: string;
  imageUrl?: string;
}

export interface CreateAdminVariantDto {
  sku: string;
  name: string;
  size?: string;
  color?: string;
  imageUrl?: string;
  ImageUrl?: string;
  price: number | string;
  stock: number;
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
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly searchService?: SearchService,
  ) {}

  async getStats() {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [paidAgg, pendingCodAgg, totalOrders, lowStockVariants, allOrders] = await Promise.all([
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
      this.prisma.order.findMany({
        select: {
          orderStatus: true,
          paymentStatus: true,
          total: true,
          createdAt: true,
        },
      }),
    ]);

    const statusCounts = new Map<OrderStatus, number>();
    for (const status of Object.values(OrderStatus)) {
      statusCounts.set(status, 0);
    }

    const dayBuckets = new Map<string, { collected: number; pending: number }>();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo);
      d.setDate(sevenDaysAgo.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      dayBuckets.set(key, { collected: 0, pending: 0 });
    }

    for (const order of allOrders ?? []) {
      statusCounts.set(order.orderStatus, (statusCounts.get(order.orderStatus) ?? 0) + 1);
      if (order.orderStatus === OrderStatus.CANCELLED) continue;

      const dayKey = new Date(order.createdAt).toISOString().slice(0, 10);
      const bucket = dayBuckets.get(dayKey);
      if (bucket) {
        const amount = Number(order.total);
        if (order.paymentStatus === PaymentStatus.PAID) {
          bucket.collected += amount;
        } else if (order.paymentStatus === PaymentStatus.PENDING) {
          bucket.pending += amount;
        }
      }
    }

    const ordersByStatus = Array.from(statusCounts.entries()).map(([status, count]) => ({
      status,
      count,
    }));

    const revenueSeries = Array.from(dayBuckets.entries()).map(([date, values]) => ({
      date,
      collected: Number(values.collected.toFixed(2)),
      pending: Number(values.pending.toFixed(2)),
    }));

    return {
      collectedRevenue: Number(paidAgg._sum.total ?? 0).toFixed(2),
      pendingCodRevenue: Number(pendingCodAgg._sum.total ?? 0).toFixed(2),
      totalOrders,
      lowStockCount: lowStockVariants.length,
      lowStockVariants,
      ordersByStatus,
      revenueSeries,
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

    const created = await this.prisma.product.create({
      data: {
        name: dto.name.trim(),
        slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
        description: dto.description.trim(),
        basePrice: Number(dto.basePrice).toFixed(2),
        categoryId: Number(dto.categoryId),
        images: dto.images ?? [],
        isActive: true,
        isFeatured: Boolean(dto.isFeatured),
        isFlashSale: Boolean(dto.isFlashSale),
        variants: {
          create: dto.variants.map((v) => ({
            sku: v.sku.trim(),
            name: v.name.trim(),
            size: v.size?.trim() || null,
            color: v.color?.trim() || null,
            ImageUrl: v.imageUrl?.trim() || v.ImageUrl?.trim() || null,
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

    await this.searchService?.indexProduct(created);
    return created;
  }

  async updateProduct(id: number, dto: UpdateAdminProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        description: dto.description?.trim(),
        basePrice: dto.basePrice !== undefined ? Number(dto.basePrice).toFixed(2) : undefined,
        categoryId: dto.categoryId !== undefined ? Number(dto.categoryId) : undefined,
        isActive: dto.isActive,
        isFeatured: dto.isFeatured,
        isFlashSale: dto.isFlashSale,
        images: dto.images,
      },
      include: {
        category: true,
        variants: true,
      },
    });

    await this.searchService?.indexProduct(updated);
    return updated;
  }

  async deleteProduct(id: number) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    await this.prisma.product.delete({ where: { id } });
    await this.searchService?.deleteProduct(id);
    return { deleted: true };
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

  async createVariant(productId: number, dto: CreateAdminVariantDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    if (!dto?.sku?.trim() || !dto?.name?.trim()) {
      throw new BadRequestException('Variant SKU and name are required');
    }

    return this.prisma.productVariant.create({
      data: {
        productId,
        sku: dto.sku.trim(),
        name: dto.name.trim(),
        size: dto.size?.trim() || null,
        color: dto.color?.trim() || null,
        ImageUrl: dto.imageUrl?.trim() || dto.ImageUrl?.trim() || null,
        price: Number(dto.price ?? product.basePrice).toFixed(2),
        stock: Math.max(0, Number(dto.stock) || 0),
      },
    });
  }

  async createCategory(dto: CreateAdminCategoryDto) {
    if (!dto?.name?.trim()) {
      throw new BadRequestException('Category name is required');
    }
    const slug = dto.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');

    return this.prisma.category.create({
      data: {
        name: dto.name.trim(),
        slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
        description: dto.description?.trim() || null,
        imageUrl: dto.imageUrl?.trim() || null,
      },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async updateCategory(id: number, dto: UpdateAdminCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    return this.prisma.category.update({
      where: { id },
      data: {
        name: dto.name?.trim(),
        description: dto.description !== undefined ? dto.description.trim() || null : undefined,
        imageUrl: dto.imageUrl !== undefined ? dto.imageUrl.trim() || null : undefined,
      },
      include: {
        _count: { select: { products: true } },
      },
    });
  }

  async deleteCategory(id: number) {
    const existing = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }
    if (existing._count.products > 0) {
      throw new BadRequestException('Cannot delete a category that has products');
    }

    await this.prisma.category.delete({ where: { id } });
    return { deleted: true };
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

  async deleteOrder(orderId: number) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    await this.prisma.order.delete({ where: { id: orderId } });
    return { deleted: true };
  }
}
