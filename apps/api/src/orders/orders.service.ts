import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { OrderStatus, PaymentMethod, PaymentStatus } from '../generated/prisma/enums.js';
import { calculateVoucherDiscount } from '../vouchers/dto/vouchers.dto.js';
import { VouchersRepository } from '../vouchers/vouchers.repository.js';
import {
  type CheckoutDto,
  type GuestCheckoutDto,
  type GuestCheckoutItemDto,
  type ShippingAddressInput,
  validateDeliveryNotes,
  validateGuestCheckoutItems,
  validateShippingAddressDto,
} from './dto/orders.dto.js';
import { OrdersRepository } from './orders.repository.js';
import { PayBridgePaymentStrategy } from './payment/paybridge-payment.strategy.js';
import { PaymentStrategyRegistry } from './payment/payment-strategy.registry.js';

export type { CheckoutDto, GuestCheckoutDto, GuestCheckoutItemDto, ShippingAddressInput };

interface CheckoutLineItem {
  variantId: number;
  quantity: number;
  variant: {
    sku: string;
    name: string;
    price: Prisma.Decimal | string | number;
    product: {
      name: string;
      isActive: boolean;
      discountPercent?: number;
    };
  };
}

const FREE_SHIPPING_THRESHOLD = 100;
const FLAT_SHIPPING_FEE = 5;

@Injectable()
export class OrdersService {
  constructor(
    private readonly ordersRepository: OrdersRepository,
    private readonly paymentRegistry: PaymentStrategyRegistry,
    @Optional() private readonly payBridgeStrategy?: PayBridgePaymentStrategy,
    @Optional() private readonly vouchersRepository?: VouchersRepository,
  ) {}

  async checkout(userId: number, dto: CheckoutDto) {
    const requestedMethod = dto?.paymentMethod ?? PaymentMethod.COD;
    if (requestedMethod === PaymentMethod.PAYBRIDGE) {
      this.payBridgeStrategy?.assertConfigured?.();
    }

    const { order, resolvedAddress, cartId, cartItemsSnapshot } =
      await this.ordersRepository.runTransaction(async (tx) => {
        const cart = await this.ordersRepository.findCartWithItems(tx, userId);

        if (!cart || cart.items.length === 0) {
          throw new BadRequestException('Your cart is empty');
        }

        const addr = await this.resolveShippingAddress(tx, userId, dto);
        const created = await this.createOrderFromItems(tx, {
          userId,
          items: cart.items,
          shippingAddress: addr,
          deliveryNotes: dto?.deliveryNotes,
          paymentMethod: requestedMethod,
          voucherCode: dto?.voucherCode,
        });

        await this.ordersRepository.clearCartItems(tx, cart.id);

        return {
          order: created,
          resolvedAddress: addr,
          cartId: cart.id,
          cartItemsSnapshot: cart.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        };
      });

    return this.attachCheckoutSessionIfNeeded(
      order,
      requestedMethod,
      resolvedAddress,
      { cartId, cartItemsSnapshot },
    );
  }

  async guestCheckout(dto: GuestCheckoutDto) {
    const mergedQuantities = validateGuestCheckoutItems(dto?.items);
    const resolvedAddress = validateShippingAddressDto(dto?.shippingAddress);
    const requestedMethod = dto?.paymentMethod ?? PaymentMethod.COD;
    if (requestedMethod === PaymentMethod.PAYBRIDGE) {
      this.payBridgeStrategy?.assertConfigured?.();
    }

    const order = await this.ordersRepository.runTransaction(async (tx) => {
      const variantIds = Array.from(mergedQuantities.keys());
      const variants = await this.ordersRepository.findVariantsWithProduct(tx, variantIds);

      const variantMap = new Map(variants.map((v) => [v.id, v]));
      const lineItems: CheckoutLineItem[] = [];

      for (const [variantId, quantity] of mergedQuantities.entries()) {
        const variant = variantMap.get(variantId);
        if (!variant) {
          throw new BadRequestException('One or more items in your cart no longer exist');
        }
        lineItems.push({ variantId, quantity, variant });
      }

      return this.createOrderFromItems(tx, {
        userId: null,
        items: lineItems,
        shippingAddress: resolvedAddress,
        deliveryNotes: dto?.deliveryNotes,
        paymentMethod: requestedMethod,
      });
    });

    return this.attachCheckoutSessionIfNeeded(order, requestedMethod, resolvedAddress);
  }

  async verifyPayBridgePayment(orderId: number, sessionId?: string) {
    if (!this.payBridgeStrategy) {
      throw new BadRequestException('PayBridge payment strategy is not available');
    }

    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new BadRequestException('Valid orderId is required');
    }

    const order = await this.ordersRepository.findOrderWithItems(orderId);
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.paymentMethod !== PaymentMethod.PAYBRIDGE) {
      throw new BadRequestException('Order does not use PayBridge payment');
    }
    if (order.orderStatus === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cannot verify payment for a cancelled order');
    }
    if (order.paymentStatus === PaymentStatus.PAID) {
      return this.formatVerificationResponse(order);
    }

    const suppliedSessionId = typeof sessionId === 'string' ? sessionId.trim() : '';
    if (suppliedSessionId && order.paymentSessionId && suppliedSessionId !== order.paymentSessionId) {
      throw new BadRequestException('PayBridge session does not match this order');
    }

    const resolvedSessionId = order.paymentSessionId || suppliedSessionId;
    if (!resolvedSessionId) {
      throw new BadRequestException('Missing PayBridge session ID');
    }

    const session = await this.payBridgeStrategy.retrieveSession(resolvedSessionId);
    if (session.status !== 'success') {
      throw new BadRequestException(`Payment not completed (status: ${session.status})`);
    }

    const metadataOrderId = (session as { metadata?: Record<string, unknown> }).metadata?.orderId;
    if (
      (typeof metadataOrderId === 'string' || typeof metadataOrderId === 'number') &&
      String(metadataOrderId) !== String(order.id)
    ) {
      throw new BadRequestException('PayBridge session does not belong to this order');
    }

    const expectedAmountPaisa = Math.round(Number(order.total) * 100);
    if (session.amount !== expectedAmountPaisa) {
      throw new BadRequestException('Payment amount mismatch');
    }

    const updated = await this.ordersRepository.updateOrder(order.id, {
      paymentStatus: PaymentStatus.PAID,
      paymentSessionId: resolvedSessionId,
      orderStatus:
        order.orderStatus === OrderStatus.PENDING ? OrderStatus.CONFIRMED : order.orderStatus,
    });

    return this.formatVerificationResponse(updated);
  }

  private formatVerificationResponse(order: {
    id: number;
    orderNumber: string;
    userId: number | null;
    paymentMethod: PaymentMethod;
    paymentStatus: PaymentStatus;
    orderStatus: OrderStatus;
    total: Prisma.Decimal | string | number;
  }) {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      total: order.total,
      isGuest: order.userId === null,
    };
  }

  private async attachCheckoutSessionIfNeeded<
    T extends {
      id: number;
      orderNumber: string;
      total: unknown;
      items?: Array<{ variantId: number; quantity: number }>;
    },
  >(
    order: T,
    method: PaymentMethod,
    shippingAddress: ShippingAddressInput,
    cartRestore?: { cartId: number; cartItemsSnapshot: Array<{ variantId: number; quantity: number }> },
  ) {
    if (method !== PaymentMethod.PAYBRIDGE || !this.payBridgeStrategy) {
      return order;
    }

    let session: { sessionId: string; checkoutUrl: string };
    try {
      session = await this.payBridgeStrategy.createCheckoutSession({
        orderId: order.id,
        orderNumber: order.orderNumber,
        totalNpr: Number(order.total),
        shippingAddress,
      });
    } catch (err) {
      await this.ordersRepository.rollbackFailedPayBridgeOrder(
        order.id,
        order.items ?? [],
        cartRestore,
      );
      throw err;
    }

    await this.ordersRepository.updateOrderPaymentSession(order.id, session.sessionId);

    return {
      ...order,
      paymentSessionId: session.sessionId,
      checkoutUrl: session.checkoutUrl,
    };
  }

  private async createOrderFromItems(
    tx: Prisma.TransactionClient,
    params: {
      userId: number | null;
      items: CheckoutLineItem[];
      shippingAddress: ShippingAddressInput;
      deliveryNotes?: string;
      paymentMethod: PaymentMethod;
      voucherCode?: string;
    },
  ) {
    const paymentStrategy = this.paymentRegistry.getStrategy(params.paymentMethod);

    let subtotal = 0;
    const orderItemsData: Array<{
      variantId: number;
      productName: string;
      variantName: string;
      sku: string;
      unitPrice: string;
      quantity: number;
    }> = [];

    for (const item of params.items) {
      if (!item.variant.product.isActive) {
        throw new BadRequestException(`${item.variant.product.name} is no longer available`);
      }

      const updated = await this.ordersRepository.decrementVariantStock(
        tx,
        item.variantId,
        item.quantity,
      );

      if (updated.count === 0) {
        throw new BadRequestException(
          `Insufficient stock for ${item.variant.product.name} (${item.variant.name})`,
        );
      }

      const rawUnitPrice = Number(item.variant.price);
      const discountPercent = Math.max(0, Math.min(90, item.variant.product.discountPercent ?? 0));
      const unitPrice = Number((rawUnitPrice * (1 - discountPercent / 100)).toFixed(2));
      subtotal += unitPrice * item.quantity;

      orderItemsData.push({
        variantId: item.variantId,
        productName: item.variant.product.name,
        variantName: item.variant.name,
        sku: item.variant.sku,
        unitPrice: unitPrice.toFixed(2),
        quantity: item.quantity,
      });
    }

    let discountAmount = 0;
    let appliedVoucherCode: string | null = null;
    let claimedVoucherId: number | null = null;

    const requestedVoucherCode = params.voucherCode?.trim().toUpperCase();
    if (requestedVoucherCode) {
      if (!params.userId || !this.vouchersRepository) {
        throw new BadRequestException('Please log in to use a voucher');
      }
      const userVoucher = await this.vouchersRepository.findUserVoucherByCode(
        tx,
        params.userId,
        requestedVoucherCode,
      );
      if (!userVoucher) {
        throw new BadRequestException('Voucher not found in your collected vouchers');
      }
      if (userVoucher.usedAt) {
        throw new BadRequestException('This voucher has already been used');
      }
      if (!userVoucher.voucher.isActive) {
        throw new BadRequestException('This voucher is no longer active');
      }
      if (
        (userVoucher.expiresAt && userVoucher.expiresAt.getTime() <= Date.now()) ||
        (userVoucher.voucher.expiresAt &&
          userVoucher.voucher.expiresAt.getTime() <= Date.now())
      ) {
        throw new BadRequestException('This voucher has expired');
      }
      if (subtotal < Number(userVoucher.voucher.minOrder)) {
        throw new BadRequestException(
          `Minimum order of Rs. ${Number(userVoucher.voucher.minOrder).toFixed(2)} required for this voucher`,
        );
      }

      discountAmount = calculateVoucherDiscount(userVoucher.voucher, subtotal);
      appliedVoucherCode = userVoucher.voucher.code;
      claimedVoucherId = userVoucher.id;
    }

    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const shippingFee = discountedSubtotal >= FREE_SHIPPING_THRESHOLD ? 0 : FLAT_SHIPPING_FEE;
    const total = discountedSubtotal + shippingFee;
    const paymentResult = paymentStrategy.initiate(total);
    const orderNumber = `XC-${Date.now().toString(36).toUpperCase()}-${randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const deliveryNotes = validateDeliveryNotes(params.deliveryNotes);

    const createdOrder = await this.ordersRepository.createOrder(tx, {
      orderNumber,
      userId: params.userId,
      paymentMethod: paymentResult.paymentMethod,
      paymentStatus: paymentResult.paymentStatus,
      orderStatus: OrderStatus.PENDING,
      subtotal: subtotal.toFixed(2),
      discountAmount: discountAmount.toFixed(2),
      voucherCode: appliedVoucherCode,
      shippingFee: shippingFee.toFixed(2),
      total: total.toFixed(2),
      shippingAddress: params.shippingAddress as unknown as Prisma.InputJsonValue,
      deliveryNotes,
      items: orderItemsData,
    });

    if (claimedVoucherId && this.vouchersRepository) {
      await this.vouchersRepository.markUsed(tx, claimedVoucherId, createdOrder.id);
    }

    return createdOrder;
  }

  listMyOrders(userId: number) {
    return this.ordersRepository.findOrdersByUserId(userId);
  }

  async trackGuestOrder(rawOrderNumber: unknown, rawPhone: unknown) {
    const orderNumber =
      typeof rawOrderNumber === 'string' ? rawOrderNumber.trim().toUpperCase() : '';
    const phoneDigits =
      typeof rawPhone === 'string' ? rawPhone.replace(/\D/g, '') : '';

    if (!orderNumber) {
      throw new BadRequestException('Order number is required');
    }
    if (phoneDigits.length < 7) {
      throw new BadRequestException('Enter a valid phone number used for this order');
    }

    const order = await this.ordersRepository.findOrderByOrderNumber(orderNumber);
    if (!order) {
      throw new NotFoundException('No order found with that order number and phone');
    }

    const storedAddr = order.shippingAddress as { phone?: unknown } | null;
    const storedDigits =
      typeof storedAddr?.phone === 'string' ? storedAddr.phone.replace(/\D/g, '') : '';

    const phonesMatch =
      storedDigits.length > 0 &&
      (storedDigits === phoneDigits ||
        storedDigits.endsWith(phoneDigits) ||
        phoneDigits.endsWith(storedDigits));

    if (!phonesMatch) {
      throw new NotFoundException('No order found with that order number and phone');
    }

    return order;
  }

  async getMyOrder(userId: number, orderId: number) {
    const order = await this.ordersRepository.findOrderWithItems(orderId);
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    if (order.userId !== userId) {
      throw new ForbiddenException('You do not have access to this order');
    }
    return order;
  }

  async cancelOrder(userId: number, orderId: number) {
    return this.ordersRepository.runTransaction(async (tx) => {
      const order = await this.ordersRepository.findOrderWithItems(orderId, tx);

      if (!order) {
        throw new NotFoundException('Order not found');
      }
      if (order.userId !== userId) {
        throw new ForbiddenException('You do not have access to this order');
      }
      if (order.orderStatus !== OrderStatus.PENDING) {
        throw new BadRequestException('Only PENDING orders can be cancelled');
      }

      const claimed = await this.ordersRepository.claimOrderForCancellation(
        tx,
        orderId,
        userId,
        OrderStatus.CANCELLED,
        OrderStatus.PENDING,
        order.paymentStatus !== PaymentStatus.PAID ? PaymentStatus.FAILED : undefined,
      );

      if (claimed.count === 0) {
        throw new BadRequestException('Only PENDING orders can be cancelled');
      }

      for (const item of order.items) {
        await this.ordersRepository.incrementVariantStock(tx, item.variantId, item.quantity);
      }

      return this.ordersRepository.findOrderWithItems(orderId, tx);
    });
  }

  private async resolveShippingAddress(
    tx: Prisma.TransactionClient,
    userId: number,
    dto: CheckoutDto,
  ): Promise<ShippingAddressInput> {
    if (dto?.addressId) {
      const saved = await this.ordersRepository.findAddressById(tx, Number(dto.addressId));
      if (!saved || saved.userId !== userId) {
        throw new BadRequestException('Invalid shipping address selected');
      }
      return {
        fullName: saved.fullName,
        phone: saved.phone,
        street: saved.street,
        city: saved.city,
        state: saved.state,
        postalCode: saved.postalCode,
        country: saved.country,
      };
    }

    return validateShippingAddressDto(dto?.shippingAddress);
  }
}
