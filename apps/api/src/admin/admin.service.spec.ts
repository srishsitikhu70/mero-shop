import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { AdminService } from './admin.service.js';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: {
    order: {
      aggregate: ReturnType<typeof vi.fn>;
      count: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
    productVariant: {
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    product: {
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
  };

  beforeEach(() => {
    prisma = {
      order: {
        aggregate: vi.fn(),
        count: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
      $transaction: vi.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
      productVariant: {
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      product: {
        findMany: vi.fn(),
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
    };
    service = new AdminService(prisma as never);
  });

  it('computes collected revenue, pending COD revenue, and low stock count', async () => {
    prisma.order.aggregate
      .mockResolvedValueOnce({ _sum: { total: '250.00' } })
      .mockResolvedValueOnce({ _sum: { total: '149.00' } });
    prisma.order.count.mockResolvedValue(4);
    prisma.productVariant.findMany.mockResolvedValue([{ id: 1, stock: 2 }]);
    prisma.order.findMany.mockResolvedValue([
      {
        orderStatus: OrderStatus.DELIVERED,
        paymentStatus: PaymentStatus.PAID,
        total: '250.00',
        createdAt: new Date(),
      },
      {
        orderStatus: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
        total: '149.00',
        createdAt: new Date(),
      },
    ]);

    const stats = await service.getStats();
    expect(stats.collectedRevenue).toBe('250.00');
    expect(stats.pendingCodRevenue).toBe('149.00');
    expect(stats.totalOrders).toBe(4);
    expect(stats.lowStockCount).toBe(1);
    expect(stats.revenueSeries).toHaveLength(7);
    expect(stats.ordersByStatus.find((s) => s.status === OrderStatus.DELIVERED)?.count).toBe(1);
  });

  it('rejects invalid order status transitions', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 1,
      orderStatus: OrderStatus.PENDING,
    });

    await expect(service.updateOrderStatus(1, OrderStatus.DELIVERED)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('marks COD order payment as PAID', async () => {
    prisma.order.findUnique.mockResolvedValue({ id: 1 });
    prisma.order.update.mockResolvedValue({
      id: 1,
      paymentStatus: PaymentStatus.PAID,
    });

    const updated = await service.markOrderPaymentStatus(1, PaymentStatus.PAID);
    expect(updated.paymentStatus).toBe(PaymentStatus.PAID);
  });

  it('restores stock when admin cancels a PENDING or CONFIRMED order', async () => {
    prisma.order.findUnique
      .mockResolvedValueOnce({
        id: 5,
        orderStatus: OrderStatus.CONFIRMED,
        paymentStatus: PaymentStatus.PENDING,
        items: [{ variantId: 7, quantity: 3 }],
      })
      .mockResolvedValueOnce({
        id: 5,
        orderStatus: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.FAILED,
      });
    prisma.order.updateMany.mockResolvedValue({ count: 1 });

    const updated = await service.updateOrderStatus(5, OrderStatus.CANCELLED);
    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { stock: { increment: 3 } },
    });
    expect(updated?.orderStatus).toBe(OrderStatus.CANCELLED);
  });

  it('prevents deleting PAID orders and validates product prices/stock', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 9,
      orderStatus: OrderStatus.CONFIRMED,
      paymentStatus: PaymentStatus.PAID,
      items: [],
    });

    await expect(service.deleteOrder(9)).rejects.toThrow(BadRequestException);

    await expect(
      service.createProduct({
        name: 'Bad',
        description: 'Desc',
        basePrice: 'abc',
        categoryId: 1,
        variants: [{ sku: 'S1', name: 'V1', price: 10, stock: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createProduct({
        name: 'Bad',
        description: 'Desc',
        basePrice: 10,
        categoryId: 1,
        variants: [{ sku: 'S1', name: 'V1', price: 10, stock: 1.5 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
