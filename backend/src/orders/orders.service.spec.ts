import { BadRequestException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../generated/prisma/enums.js';
import { OrdersService } from './orders.service.js';
import { CodPaymentStrategy } from './payment/cod-payment.strategy.js';
import { PaymentStrategyRegistry } from './payment/payment-strategy.registry.js';

describe('OrdersService', () => {
  let service: OrdersService;
  let prisma: {
    cart: { findUnique: ReturnType<typeof vi.fn> };
    cartItem: { deleteMany: ReturnType<typeof vi.fn> };
    address: { findUnique: ReturnType<typeof vi.fn> };
    productVariant: { updateMany: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };
    order: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      cart: { findUnique: vi.fn() },
      cartItem: { deleteMany: vi.fn() },
      address: { findUnique: vi.fn() },
      productVariant: { updateMany: vi.fn(), update: vi.fn() },
      order: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
      $transaction: vi.fn((cb: (tx: typeof prisma) => unknown) => cb(prisma)),
    };
    const registry = new PaymentStrategyRegistry(new CodPaymentStrategy());
    service = new OrdersService(prisma as never, registry);
  });

  it('creates a COD order atomically, decrements stock, and clears cart', async () => {
    prisma.cart.findUnique.mockResolvedValue({
      id: 1,
      items: [
        {
          variantId: 10,
          quantity: 2,
          variant: {
            id: 10,
            sku: 'EL-HD-BLK',
            name: 'Matte Black',
            price: '149.00',
            stock: 5,
            product: { id: 1, name: 'Headphones', isActive: true },
          },
        },
      ],
    });
    prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });
    prisma.order.create.mockResolvedValue({
      id: 100,
      orderNumber: 'XC-TEST',
      paymentMethod: PaymentMethod.COD,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
    });

    const order = await service.checkout(1, {
      shippingAddress: {
        fullName: 'Alice',
        phone: '9800000000',
        street: '123 Main St',
        city: 'Kathmandu',
        state: 'Bagmati',
        postalCode: '44600',
      },
      deliveryNotes: 'Call before arriving',
    });

    expect(order.paymentMethod).toBe(PaymentMethod.COD);
    expect(order.paymentStatus).toBe(PaymentStatus.PENDING);
    expect(prisma.productVariant.updateMany).toHaveBeenCalledWith({
      where: { id: 10, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });
    expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { cartId: 1 } });
  });

  it('rejects checkout when stock is insufficient', async () => {
    prisma.cart.findUnique.mockResolvedValue({
      id: 1,
      items: [
        {
          variantId: 10,
          quantity: 5,
          variant: {
            id: 10,
            sku: 'EL-HD-BLK',
            name: 'Matte Black',
            price: '149.00',
            stock: 2,
            product: { id: 1, name: 'Headphones', isActive: true },
          },
        },
      ],
    });
    prisma.productVariant.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.checkout(1, {
        shippingAddress: {
          fullName: 'Alice',
          phone: '9800000000',
          street: '123 Main St',
          city: 'Kathmandu',
          state: 'Bagmati',
          postalCode: '44600',
        },
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('restores stock when cancelling a PENDING order', async () => {
    prisma.order.findUnique.mockResolvedValue({
      id: 100,
      userId: 1,
      orderStatus: OrderStatus.PENDING,
      items: [{ variantId: 10, quantity: 2 }],
    });
    prisma.order.update.mockResolvedValue({
      id: 100,
      orderStatus: OrderStatus.CANCELLED,
    });

    const cancelled = await service.cancelOrder(1, 100);
    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { stock: { increment: 2 } },
    });
    expect(cancelled.orderStatus).toBe(OrderStatus.CANCELLED);
  });
});
