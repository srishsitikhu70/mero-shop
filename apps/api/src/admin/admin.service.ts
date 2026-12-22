import {
  BadRequestException,
  ConflictException,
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
    const now = new Date();
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const sevenDaysAgo = new Date(todayUtc);
    sevenDaysAgo.setUTCDate(todayUtc.getUTCDate() - 6);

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

    const statusCounts = new Map<OrderStatus, number>();
    for (const status of Object.values(OrderStatus)) {
      statusCounts.set(status, 0);
    }

    const dayBuckets = new Map<string, { collected: number; pending: number }>();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(sevenDaysAgo);
      d.setUTCDate(sevenDaysAgo.getUTCDate() + i);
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

  private parsePrice(raw: unknown, field = 'Price'): string {
    const num = Number(raw);
    if (!Number.isFinite(num) || num < 0) {
      throw new BadRequestException(`${field} must be a non-negative number`);
    }
    return num.toFixed(2);
  }

  private parseStock(raw: unknown): number {
    const num = Number(raw);
    if (!Number.isInteger(num) || num < 0) {
      throw new BadRequestException('Stock must be a non-negative integer');
    }
    return num;
  }

  private requireText(raw: unknown, field: string): string {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      throw new BadRequestException(`${field} is required`);
    }
    return raw.trim();
  }

  private makeSlug(raw: string, fallbackPrefix: string): string {
    const base = raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const suffix = Date.now().toString(36).slice(-4);
    return `${base || fallbackPrefix}-${suffix}`;
  }

  private rethrowPrismaError(err: unknown): never {
    const code = (err as { code?: unknown })?.code;
    if (code === 'P2002') {
      throw new ConflictException('A record with that unique value already exists');
    }
    if (code === 'P2003') {
      throw new BadRequestException('Referenced record does not exist or is still in use');
    }
    throw err;
  }

  async createProduct(dto: CreateAdminProductDto) {
    const name = this.requireText(dto?.name, 'Product name');
    const description = this.requireText(dto?.description, 'Product description');
    const basePrice = this.parsePrice(dto?.basePrice, 'Base price');
    const categoryId = Number(dto?.categoryId);
    if (!Number.isInteger(categoryId) || categoryId <= 0) {
      throw new BadRequestException('Valid categoryId is required');
    }
    if (!Array.isArray(dto.variants) || dto.variants.length === 0) {
      throw new BadRequestException('At least one product variant is required');
    }

    const variantsData = dto.variants.map((v) => ({
      sku: this.requireText(v?.sku, 'Variant SKU'),
      name: this.requireText(v?.name, 'Variant name'),
      size: typeof v?.size === 'string' ? v.size.trim() || null : null,
      color: typeof v?.color === 'string' ? v.color.trim() || null : null,
      ImageUrl:
        (typeof v?.imageUrl === 'string' ? v.imageUrl.trim() : '') ||
        (typeof v?.ImageUrl === 'string' ? v.ImageUrl.trim() : '') ||
        null,
      price: this.parsePrice(v?.price ?? dto.basePrice, 'Variant price'),
      stock: this.parseStock(v?.stock),
    }));

    const images = Array.isArray(dto.images)
      ? dto.images.filter((url): url is string => typeof url === 'string' && url.trim().length > 0).map((url) => url.trim())
      : [];

    const slug = this.makeSlug(
      typeof dto.slug === 'string' && dto.slug.trim() ? dto.slug : name,
      'product',
    );

    try {
      const created = await this.prisma.product.create({
        data: {
          name,
          slug,
          description,
          basePrice,
          categoryId,
          images,
          isActive: true,
          isFeatured: Boolean(dto.isFeatured),
          isFlashSale: Boolean(dto.isFlashSale),
          variants: {
            create: variantsData,
          },
        },
        include: {
          category: true,
          variants: true,
        },
      });

      await this.searchService?.indexProduct(created);
      return created;
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async updateProduct(id: number, dto: UpdateAdminProductDto) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    const name = dto?.name !== undefined ? this.requireText(dto.name, 'Product name') : undefined;
    const description =
      dto?.description !== undefined
        ? this.requireText(dto.description, 'Product description')
        : undefined;
    const basePrice =
      dto?.basePrice !== undefined ? this.parsePrice(dto.basePrice, 'Base price') : undefined;
    let categoryId: number | undefined;
    if (dto?.categoryId !== undefined) {
      categoryId = Number(dto.categoryId);
      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        throw new BadRequestException('Valid categoryId is required');
      }
    }
    if (dto?.isActive !== undefined && typeof dto.isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean');
    }
    if (dto?.isFeatured !== undefined && typeof dto.isFeatured !== 'boolean') {
      throw new BadRequestException('isFeatured must be a boolean');
    }
    if (dto?.isFlashSale !== undefined && typeof dto.isFlashSale !== 'boolean') {
      throw new BadRequestException('isFlashSale must be a boolean');
    }
    const images =
      dto?.images !== undefined
        ? Array.isArray(dto.images)
          ? dto.images
              .filter((url): url is string => typeof url === 'string' && url.trim().length > 0)
              .map((url) => url.trim())
          : (() => {
              throw new BadRequestException('images must be an array');
            })()
        : undefined;

    try {
      const updated = await this.prisma.product.update({
        where: { id },
        data: {
          name,
          description,
          basePrice,
          categoryId,
          isActive: dto?.isActive,
          isFeatured: dto?.isFeatured,
          isFlashSale: dto?.isFlashSale,
          images,
        },
        include: {
          category: true,
          variants: true,
        },
      });

      await this.searchService?.indexProduct(updated);
      return updated;
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async deleteProduct(id: number) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    try {
      await this.prisma.product.delete({ where: { id } });
    } catch (err) {
      const code = (err as { code?: unknown })?.code;
      if (code === 'P2003') {
        throw new BadRequestException(
          'Cannot delete a product that appears in existing orders. Hide/deactivate it instead.',
        );
      }
      throw err;
    }
    await this.searchService?.deleteProduct(id);
    return { deleted: true };
  }

  async updateVariantStock(variantId: number, stock: number) {
    const parsedStock = this.parseStock(stock);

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
    const sku = this.requireText(dto?.sku, 'Variant SKU');
    const name = this.requireText(dto?.name, 'Variant name');
    const price = this.parsePrice(dto?.price ?? product.basePrice, 'Variant price');
    const stock = this.parseStock(dto?.stock);

    try {
      return await this.prisma.productVariant.create({
        data: {
          productId,
          sku,
          name,
          size: typeof dto?.size === 'string' ? dto.size.trim() || null : null,
          color: typeof dto?.color === 'string' ? dto.color.trim() || null : null,
          ImageUrl:
            (typeof dto?.imageUrl === 'string' ? dto.imageUrl.trim() : '') ||
            (typeof dto?.ImageUrl === 'string' ? dto.ImageUrl.trim() : '') ||
            null,
          price,
          stock,
        },
      });
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async createCategory(dto: CreateAdminCategoryDto) {
    const name = this.requireText(dto?.name, 'Category name');
    const slug = this.makeSlug(name, 'category');

    try {
      return await this.prisma.category.create({
        data: {
          name,
          slug,
          description: typeof dto?.description === 'string' ? dto.description.trim() || null : null,
          imageUrl: typeof dto?.imageUrl === 'string' ? dto.imageUrl.trim() || null : null,
        },
        include: {
          _count: { select: { products: true } },
        },
      });
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async updateCategory(id: number, dto: UpdateAdminCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    const name = dto?.name !== undefined ? this.requireText(dto.name, 'Category name') : undefined;
    const description =
      dto?.description !== undefined
        ? typeof dto.description === 'string'
          ? dto.description.trim() || null
          : null
        : undefined;
    const imageUrl =
      dto?.imageUrl !== undefined
        ? typeof dto.imageUrl === 'string'
          ? dto.imageUrl.trim() || null
          : null
        : undefined;

    try {
      return await this.prisma.category.update({
        where: { id },
        data: {
          name,
          description,
          imageUrl,
        },
        include: {
          _count: { select: { products: true } },
        },
      });
    } catch (err) {
      this.rethrowPrismaError(err);
    }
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

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      const allowed = VALID_TRANSITIONS[order.orderStatus];
      if (!allowed.includes(nextStatus)) {
        throw new BadRequestException(
          `Cannot transition order from ${order.orderStatus} to ${nextStatus}`,
        );
      }

      const claimed = await tx.order.updateMany({
        where: { id: orderId, orderStatus: order.orderStatus },
        data: {
          orderStatus: nextStatus,
          ...(nextStatus === OrderStatus.CANCELLED && order.paymentStatus !== PaymentStatus.PAID
            ? { paymentStatus: PaymentStatus.FAILED }
            : {}),
        },
      });
      if (claimed.count === 0) {
        throw new BadRequestException('Order status changed concurrently; please retry');
      }

      if (nextStatus === OrderStatus.CANCELLED) {
        for (const item of order.items ?? []) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      return tx.order.findUnique({
        where: { id: orderId },
        include: {
          user: { select: { id: true, email: true, name: true } },
          items: true,
        },
      });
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
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (
        order.paymentStatus === PaymentStatus.PAID ||
        order.orderStatus === OrderStatus.SHIPPED ||
        order.orderStatus === OrderStatus.DELIVERED
      ) {
        throw new BadRequestException(
          'Cannot delete paid, shipped, or delivered orders. Cancel unpaid pending orders instead.',
        );
      }

      if (
        order.orderStatus === OrderStatus.PENDING ||
        order.orderStatus === OrderStatus.CONFIRMED
      ) {
        for (const item of order.items ?? []) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      await tx.order.delete({ where: { id: orderId } });
      return { deleted: true };
    });
  }
}
