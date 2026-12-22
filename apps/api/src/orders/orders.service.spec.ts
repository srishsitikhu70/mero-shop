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
    productVariant: {
      findMany: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    order: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      cart: { findUnique: vi.fn() },
      cartItem: { deleteMany: vi.fn() },
      address: { findUnique: vi.fn() },
      productVariant: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
      order: {
        create: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
        delete: vi.fn(),
      },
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
    prisma.order.findUnique
      .mockResolvedValueOnce({
        id: 100,
        userId: 1,
        orderStatus: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.PENDING,
        items: [{ variantId: 10, quantity: 2 }],
      })
      .mockResolvedValueOnce({
        id: 100,
        orderStatus: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.FAILED,
      });
    prisma.order.updateMany.mockResolvedValue({ count: 1 });

    const cancelled = await service.cancelOrder(1, 100);
    expect(prisma.order.updateMany).toHaveBeenCalledWith({
      where: { id: 100, userId: 1, orderStatus: OrderStatus.PENDING },
      data: {
        orderStatus: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.FAILED,
      },
    });
    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { stock: { increment: 2 } },
    });
    expect(cancelled?.orderStatus).toBe(OrderStatus.CANCELLED);
  });

  it('creates a guest COD order with userId null when shipping address is provided', async () => {
    prisma.productVariant.findMany.mockResolvedValue([
      {
        id: 10,
        sku: 'EL-HD-BLK',
        name: 'Matte Black',
        price: '50.00',
        stock: 5,
        product: { id: 1, name: 'Headphones', isActive: true },
      },
    ]);
    prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });
    prisma.order.create.mockResolvedValue({
      id: 101,
      userId: null,
      orderNumber: 'XC-GUEST',
      paymentMethod: PaymentMethod.COD,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
    });

    const order = await service.guestCheckout({
      items: [{ variantId: 10, quantity: 1 }],
      shippingAddress: {
        fullName: 'Guest Shopper',
        phone: '9811111111',
        street: '456 Ring Road',
        city: 'Lalitpur',
        state: 'Bagmati',
        postalCode: '44700',
      },
    });

    expect(order.userId).toBeNull();
    expect(prisma.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: null,
          subtotal: '50.00',
          shippingFee: '5.00',
          total: '55.00',
        }),
      }),
    );
  });

  it('rejects guest checkout when shipping address or items are missing', async () => {
    await expect(
      service.guestCheckout({
        items: [],
        shippingAddress: {
          fullName: 'Guest',
          phone: '9800000000',
          street: 'Street',
          city: 'City',
          state: 'State',
          postalCode: '44600',
        },
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.guestCheckout({
        items: [{ variantId: 10, quantity: 1 }],
        shippingAddress: {
          fullName: '',
          phone: '9800000000',
          street: 'Street',
          city: 'City',
          state: 'State',
          postalCode: '44600',
        },
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('attaches a PayBridge checkout session on guest checkout when PAYBRIDGE is selected', async () => {
    const payBridgeStrategy = {
      method: PaymentMethod.PAYBRIDGE,
      initiate: vi.fn().mockResolvedValue({
        paymentMethod: PaymentMethod.PAYBRIDGE,
        paymentStatus: PaymentStatus.PENDING,
      }),
      createCheckoutSession: vi.fn().mockResolvedValue({
        sessionId: 'cs_test_123',
        checkoutUrl: 'https://checkout.paybridge.np/cs_test_123',
      }),
      retrieveSession: vi.fn(),
    };
    const registry = new PaymentStrategyRegistry(
      new CodPaymentStrategy(),
      payBridgeStrategy as never,
    );
    const pbService = new OrdersService(
      prisma as never,
      registry,
      payBridgeStrategy as never,
    );

    prisma.productVariant.findMany.mockResolvedValue([
      {
        id: 10,
        sku: 'EL-HD-BLK',
        name: 'Matte Black',
        price: '50.00',
        stock: 5,
        product: { id: 1, name: 'Headphones', isActive: true },
      },
    ]);
    prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });
    prisma.order.create.mockResolvedValue({
      id: 201,
      userId: null,
      orderNumber: 'XC-PB-1',
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
      total: '55.00',
    });
    prisma.order.update.mockResolvedValue({ id: 201, paymentSessionId: 'cs_test_123' });

    const result = await pbService.guestCheckout({
      items: [{ variantId: 10, quantity: 1 }],
      paymentMethod: PaymentMethod.PAYBRIDGE,
      shippingAddress: {
        fullName: 'Guest Shopper',
        phone: '9811111111',
        street: '456 Ring Road',
        city: 'Lalitpur',
        state: 'Bagmati',
        postalCode: '44700',
      },
    });

    expect(payBridgeStrategy.createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: 201,
        orderNumber: 'XC-PB-1',
        totalNpr: 55,
      }),
    );
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 201 },
      data: { paymentSessionId: 'cs_test_123' },
    });
    expect((result as { checkoutUrl?: string }).checkoutUrl).toBe(
      'https://checkout.paybridge.np/cs_test_123',
    );
  });

  it('verifies a PayBridge payment and marks the order PAID and CONFIRMED', async () => {
    const payBridgeStrategy = {
      method: PaymentMethod.PAYBRIDGE,
      initiate: vi.fn(),
      createCheckoutSession: vi.fn(),
      retrieveSession: vi.fn().mockResolvedValue({
        id: 'cs_test_123',
        status: 'success',
        amount: 5500,
      }),
    };
    const registry = new PaymentStrategyRegistry(
      new CodPaymentStrategy(),
      payBridgeStrategy as never,
    );
    const pbService = new OrdersService(
      prisma as never,
      registry,
      payBridgeStrategy as never,
    );

    prisma.order.findUnique.mockResolvedValue({
      id: 201,
      userId: 9,
      orderNumber: 'XC-PB-1',
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
      paymentSessionId: 'cs_test_123',
      total: '55.00',
      items: [],
    });
    prisma.order.update.mockResolvedValue({
      id: 201,
      userId: 9,
      orderNumber: 'XC-PB-1',
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PAID,
      orderStatus: OrderStatus.CONFIRMED,
      paymentSessionId: 'cs_test_123',
      total: '55.00',
      shippingAddress: { fullName: 'Secret PII' },
      items: [],
    });

    const verified = await pbService.verifyPayBridgePayment(201, 'cs_test_123');
    expect(payBridgeStrategy.retrieveSession).toHaveBeenCalledWith('cs_test_123');
    expect(prisma.order.update).toHaveBeenCalledWith({
      where: { id: 201 },
      data: {
        paymentStatus: PaymentStatus.PAID,
        paymentSessionId: 'cs_test_123',
        orderStatus: OrderStatus.CONFIRMED,
      },
      include: { items: true },
    });
    expect(verified.paymentStatus).toBe(PaymentStatus.PAID);
    expect(verified.orderStatus).toBe(OrderStatus.CONFIRMED);
    expect(verified.isGuest).toBe(false);
    expect('shippingAddress' in verified).toBe(false);
    expect('paymentSessionId' in verified).toBe(false);
  });

  it('rejects PayBridge verification when session does not match order or orderId is invalid', async () => {
    const payBridgeStrategy = {
      method: PaymentMethod.PAYBRIDGE,
      initiate: vi.fn(),
      createCheckoutSession: vi.fn(),
      retrieveSession: vi.fn().mockResolvedValue({
        id: 'cs_other',
        status: 'success',
        amount: 5500,
        metadata: { orderId: '999' },
      }),
    };
    const registry = new PaymentStrategyRegistry(
      new CodPaymentStrategy(),
      payBridgeStrategy as never,
    );
    const pbService = new OrdersService(
      prisma as never,
      registry,
      payBridgeStrategy as never,
    );

    await expect(pbService.verifyPayBridgePayment(Number.NaN)).rejects.toThrow(BadRequestException);

    prisma.order.findUnique.mockResolvedValue({
      id: 201,
      userId: null,
      orderNumber: 'XC-PB-1',
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
      paymentSessionId: 'cs_expected',
      total: '55.00',
      items: [],
    });

    await expect(pbService.verifyPayBridgePayment(201, 'cs_other')).rejects.toThrow(
      BadRequestException,
    );

    prisma.order.findUnique.mockResolvedValue({
      id: 201,
      userId: null,
      orderNumber: 'XC-PB-1',
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
      paymentSessionId: null,
      total: '55.00',
      items: [],
    });

    await expect(pbService.verifyPayBridgePayment(201, 'cs_other')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rolls back order, stock, and cart when PayBridge session creation fails', async () => {
    const payBridgeStrategy = {
      method: PaymentMethod.PAYBRIDGE,
      assertConfigured: vi.fn(),
      initiate: vi.fn().mockReturnValue({
        paymentMethod: PaymentMethod.PAYBRIDGE,
        paymentStatus: PaymentStatus.PENDING,
      }),
      createCheckoutSession: vi.fn().mockRejectedValue(new Error('PayBridge down')),
      retrieveSession: vi.fn(),
    };
    const registry = new PaymentStrategyRegistry(
      new CodPaymentStrategy(),
      payBridgeStrategy as never,
    );
    const pbService = new OrdersService(
      prisma as never,
      registry,
      payBridgeStrategy as never,
    );

    prisma.productVariant.findMany.mockResolvedValue([
      {
        id: 10,
        sku: 'EL-HD-BLK',
        name: 'Matte Black',
        price: '50.00',
        stock: 5,
        product: { id: 1, name: 'Headphones', isActive: true },
      },
    ]);
    prisma.productVariant.updateMany.mockResolvedValue({ count: 1 });
    prisma.order.create.mockResolvedValue({
      id: 202,
      userId: null,
      orderNumber: 'XC-PB-2',
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PENDING,
      orderStatus: OrderStatus.PENDING,
      total: '55.00',
      items: [{ variantId: 10, quantity: 1 }],
    });

    await expect(
      pbService.guestCheckout({
        items: [{ variantId: 10, quantity: 1 }],
        paymentMethod: PaymentMethod.PAYBRIDGE,
        shippingAddress: {
          fullName: 'Guest Shopper',
          phone: '9811111111',
          street: '456 Ring Road',
          city: 'Lalitpur',
          state: 'Bagmati',
          postalCode: '44700',
        },
      }),
    ).rejects.toThrow('PayBridge down');

    expect(prisma.productVariant.update).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { stock: { increment: 1 } },
    });
    expect(prisma.order.delete).toHaveBeenCalledWith({ where: { id: 202 } });
  });

  it('rejects non-string shipping address fields with BadRequestException', async () => {
    await expect(
      service.guestCheckout({
        items: [{ variantId: 10, quantity: 1 }],
        shippingAddress: {
          fullName: 123 as unknown as string,
          phone: '9800000000',
          street: 'Street',
          city: 'City',
          state: 'State',
          postalCode: '44600',
        },
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
