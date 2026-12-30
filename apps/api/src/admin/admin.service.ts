import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { parseStock } from '../common/dto/validation.util.js';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { SearchService } from '../search/search.service.js';
import { AdminRepository } from './admin.repository.js';
import {
  type CreateAdminCategoryDto,
  type CreateAdminProductDto,
  type CreateAdminVariantDto,
  type UpdateAdminCategoryDto,
  type UpdateAdminProductDto,
  validateCreateCategoryDto,
  validateCreateProductDto,
  validateCreateVariantDto,
  validateUpdateCategoryDto,
  validateUpdateProductDto,
} from './dto/admin.dto.js';

export type {
  CreateAdminCategoryDto,
  CreateAdminProductDto,
  CreateAdminVariantDto,
  UpdateAdminCategoryDto,
  UpdateAdminProductDto,
};

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
};

const FLASH_SALE_DURATION_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AdminService {
  constructor(
    private readonly adminRepository: AdminRepository,
    @Optional() private readonly searchService?: SearchService,
  ) {}

  async getStats() {
    const now = new Date();
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const sevenDaysAgo = new Date(todayUtc);
    sevenDaysAgo.setUTCDate(todayUtc.getUTCDate() - 6);

    const [paidAgg, pendingCodAgg, totalOrders, lowStockVariants, allOrders] =
      await this.adminRepository.getDashboardData();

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
    return this.adminRepository.listProducts();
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
    const {
      name,
      description,
      basePrice,
      discountPercent,
      categoryId,
      images,
      isFeatured,
      isFlashSale,
      variants,
      rawSlug,
    } = validateCreateProductDto(dto);
    const slug = this.makeSlug(rawSlug, 'product');

    try {
      const created = await this.adminRepository.createProduct({
        name,
        slug,
        description,
        basePrice,
        discountPercent,
        categoryId,
        images,
        isActive: true,
        isFeatured,
        isFlashSale,
        flashSaleEndsAt: isFlashSale ? new Date(Date.now() + FLASH_SALE_DURATION_MS) : null,
        variants: {
          create: variants,
        },
      });

      await this.searchService?.indexProduct(created);
      return created;
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async updateProduct(id: number, dto: UpdateAdminProductDto) {
    const existing = await this.adminRepository.findProductById(id);
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    const data = validateUpdateProductDto(dto);
    const flashSalePatch =
      data.isFlashSale === true
        ? {
            flashSaleEndsAt:
              !existing.isFlashSale ||
              !existing.flashSaleEndsAt ||
              existing.flashSaleEndsAt.getTime() <= Date.now()
                ? new Date(Date.now() + FLASH_SALE_DURATION_MS)
                : existing.flashSaleEndsAt,
          }
        : data.isFlashSale === false
          ? { flashSaleEndsAt: null }
          : {};

    try {
      const updated = await this.adminRepository.updateProduct(id, {
        ...data,
        ...flashSalePatch,
      });

      await this.searchService?.indexProduct(updated);
      return updated;
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async deleteProduct(id: number) {
    const existing = await this.adminRepository.findProductById(id);
    if (!existing) {
      throw new NotFoundException('Product not found');
    }

    try {
      await this.adminRepository.deleteProduct(id);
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
    const parsedStock = parseStock(stock);

    const existing = await this.adminRepository.findVariantById(variantId);
    if (!existing) {
      throw new NotFoundException('Variant not found');
    }

    return this.adminRepository.updateVariantStock(variantId, parsedStock);
  }

  async createVariant(productId: number, dto: CreateAdminVariantDto) {
    const product = await this.adminRepository.findProductById(productId);
    if (!product) {
      throw new NotFoundException('Product not found');
    }
    const data = validateCreateVariantDto(dto, product.basePrice.toString());

    try {
      return await this.adminRepository.createVariant({
        productId,
        ...data,
      });
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async createCategory(dto: CreateAdminCategoryDto) {
    const data = validateCreateCategoryDto(dto);
    const slug = this.makeSlug(data.name, 'category');

    try {
      return await this.adminRepository.createCategory({
        ...data,
        slug,
      });
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async updateCategory(id: number, dto: UpdateAdminCategoryDto) {
    const existing = await this.adminRepository.findCategoryById(id);
    if (!existing) {
      throw new NotFoundException('Category not found');
    }

    const data = validateUpdateCategoryDto(dto);

    try {
      return await this.adminRepository.updateCategory(id, data);
    } catch (err) {
      this.rethrowPrismaError(err);
    }
  }

  async deleteCategory(id: number) {
    const existing = await this.adminRepository.findCategoryWithProductCount(id);
    if (!existing) {
      throw new NotFoundException('Category not found');
    }
    if (existing._count.products > 0) {
      throw new BadRequestException('Cannot delete a category that has products');
    }

    await this.adminRepository.deleteCategory(id);
    return { deleted: true };
  }

  listOrders() {
    return this.adminRepository.listOrders();
  }

  async updateOrderStatus(orderId: number, nextStatus: OrderStatus) {
    if (!Object.values(OrderStatus).includes(nextStatus)) {
      throw new BadRequestException('Invalid order status');
    }

    return this.adminRepository.runTransaction(async (tx) => {
      const order = await this.adminRepository.findOrderWithItems(orderId, tx);
      if (!order) {
        throw new NotFoundException('Order not found');
      }

      const allowed = VALID_TRANSITIONS[order.orderStatus];
      if (!allowed.includes(nextStatus)) {
        throw new BadRequestException(
          `Cannot transition order from ${order.orderStatus} to ${nextStatus}`,
        );
      }

      const markPaymentFailed =
        nextStatus === OrderStatus.CANCELLED && order.paymentStatus !== PaymentStatus.PAID;
      const claimed = await this.adminRepository.claimOrderStatus(
        tx,
        orderId,
        order.orderStatus,
        nextStatus,
        markPaymentFailed,
      );
      if (claimed.count === 0) {
        throw new BadRequestException('Order status changed concurrently; please retry');
      }

      if (nextStatus === OrderStatus.CANCELLED) {
        for (const item of order.items ?? []) {
          await this.adminRepository.incrementVariantStock(tx, item.variantId, item.quantity);
        }
      }

      return this.adminRepository.findOrderWithUserAndItems(orderId, tx);
    });
  }

  async markOrderPaymentStatus(orderId: number, paymentStatus: PaymentStatus) {
    if (!Object.values(PaymentStatus).includes(paymentStatus)) {
      throw new BadRequestException('Invalid payment status');
    }

    const order = await this.adminRepository.findOrderById(orderId);
    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return this.adminRepository.updateOrderPaymentStatus(orderId, paymentStatus);
  }

  async deleteOrder(orderId: number) {
    return this.adminRepository.runTransaction(async (tx) => {
      const order = await this.adminRepository.findOrderWithItems(orderId, tx);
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
          await this.adminRepository.incrementVariantStock(tx, item.variantId, item.quantity);
        }
      }

      await this.adminRepository.deleteOrder(orderId, tx);
      return { deleted: true };
    });
  }
}
