import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { AdminService } from './admin.service.js';

describe('AdminService', () => {
  let service: AdminService;
  let adminRepository: {
    runTransaction: ReturnType<typeof vi.fn>;
    getDashboardData: ReturnType<typeof vi.fn>;
    listProducts: ReturnType<typeof vi.fn>;
    findProductById: ReturnType<typeof vi.fn>;
    createProduct: ReturnType<typeof vi.fn>;
    updateProduct: ReturnType<typeof vi.fn>;
    deleteProduct: ReturnType<typeof vi.fn>;
    findVariantById: ReturnType<typeof vi.fn>;
    updateVariantStock: ReturnType<typeof vi.fn>;
    createVariant: ReturnType<typeof vi.fn>;
    findCategoryById: ReturnType<typeof vi.fn>;
    findCategoryWithProductCount: ReturnType<typeof vi.fn>;
    createCategory: ReturnType<typeof vi.fn>;
    updateCategory: ReturnType<typeof vi.fn>;
    deleteCategory: ReturnType<typeof vi.fn>;
    listOrders: ReturnType<typeof vi.fn>;
    findOrderById: ReturnType<typeof vi.fn>;
    findOrderWithItems: ReturnType<typeof vi.fn>;
    findOrderWithUserAndItems: ReturnType<typeof vi.fn>;
    claimOrderStatus: ReturnType<typeof vi.fn>;
    incrementVariantStock: ReturnType<typeof vi.fn>;
    updateOrderPaymentStatus: ReturnType<typeof vi.fn>;
    deleteOrder: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    adminRepository = {
      runTransaction: vi.fn((cb: (tx: unknown) => unknown) => cb({})),
      getDashboardData: vi.fn(),
      listProducts: vi.fn(),
      findProductById: vi.fn(),
      createProduct: vi.fn(),
      updateProduct: vi.fn(),
      deleteProduct: vi.fn(),
      findVariantById: vi.fn(),
      updateVariantStock: vi.fn(),
      createVariant: vi.fn(),
      findCategoryById: vi.fn(),
      findCategoryWithProductCount: vi.fn(),
      createCategory: vi.fn(),
      updateCategory: vi.fn(),
      deleteCategory: vi.fn(),
      listOrders: vi.fn(),
      findOrderById: vi.fn(),
      findOrderWithItems: vi.fn(),
      findOrderWithUserAndItems: vi.fn(),
      claimOrderStatus: vi.fn(),
      incrementVariantStock: vi.fn(),
      updateOrderPaymentStatus: vi.fn(),
      deleteOrder: vi.fn(),
    };
    service = new AdminService(adminRepository as never);
  });

  it('computes collected revenue, pending COD revenue, and low stock count', async () => {
    adminRepository.getDashboardData.mockResolvedValue([
      { _sum: { total: '250.00' } },
      { _sum: { total: '149.00' } },
      4,
      [{ id: 1, stock: 2 }],
      [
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
      ],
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
    adminRepository.findOrderWithItems.mockResolvedValue({
      id: 1,
      orderStatus: OrderStatus.PENDING,
    });

    await expect(service.updateOrderStatus(1, OrderStatus.DELIVERED)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('marks COD order payment as PAID', async () => {
    adminRepository.findOrderById.mockResolvedValue({ id: 1 });
    adminRepository.updateOrderPaymentStatus.mockResolvedValue({
      id: 1,
      paymentStatus: PaymentStatus.PAID,
    });

    const updated = await service.markOrderPaymentStatus(1, PaymentStatus.PAID);
    expect(updated.paymentStatus).toBe(PaymentStatus.PAID);
  });

  it('restores stock when admin cancels a PENDING or CONFIRMED order', async () => {
    adminRepository.findOrderWithItems.mockResolvedValue({
      id: 5,
      orderStatus: OrderStatus.CONFIRMED,
      paymentStatus: PaymentStatus.PENDING,
      items: [{ variantId: 7, quantity: 3 }],
    });
    adminRepository.findOrderWithUserAndItems.mockResolvedValue({
      id: 5,
      orderStatus: OrderStatus.CANCELLED,
      paymentStatus: PaymentStatus.FAILED,
    });
    adminRepository.claimOrderStatus.mockResolvedValue({ count: 1 });

    const updated = await service.updateOrderStatus(5, OrderStatus.CANCELLED);
    expect(adminRepository.incrementVariantStock).toHaveBeenCalledWith(expect.anything(), 7, 3);
    expect(updated?.orderStatus).toBe(OrderStatus.CANCELLED);
  });

  it('prevents deleting PAID orders and validates product prices/stock', async () => {
    adminRepository.findOrderWithItems.mockResolvedValue({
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
