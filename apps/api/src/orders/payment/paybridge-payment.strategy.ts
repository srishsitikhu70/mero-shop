import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PayBridgeNP } from '@paybridge-np/sdk';
import { PaymentMethod, PaymentStatus } from '../../generated/prisma/enums.js';
import type { PaymentInitiationResult, PaymentStrategy } from './payment.strategy.js';

export interface PayBridgeShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country?: string;
}

@Injectable()
export class PayBridgePaymentStrategy implements PaymentStrategy {
  readonly method = PaymentMethod.PAYBRIDGE;

  constructor(private readonly configService: ConfigService) {}

  initiate(_amount: number): PaymentInitiationResult {
    return {
      paymentMethod: PaymentMethod.PAYBRIDGE,
      paymentStatus: PaymentStatus.PENDING,
    };
  }

  assertConfigured(): void {
    const apiKey = this.configService.get<string>('PAYBRIDGENP_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException('PayBridgeNP is not configured on the server');
    }
  }

  private getClient(): PayBridgeNP {
    const apiKey = this.configService.get<string>('PAYBRIDGENP_API_KEY')?.trim();
    if (!apiKey) {
      throw new ServiceUnavailableException('PayBridgeNP is not configured on the server');
    }
    return new PayBridgeNP({ apiKey });
  }

  async createCheckoutSession(params: {
    orderId: number;
    orderNumber: string;
    totalNpr: number;
    shippingAddress: PayBridgeShippingAddress;
  }): Promise<{ sessionId: string; checkoutUrl: string }> {
    const client = this.getClient();
    const rawFrontendUrls = (
      this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000'
    )
      .split(',')
      .map((url) => url.trim().replace(/\/+$/, ''))
      .filter(Boolean);
    const frontendUrl = rawFrontendUrls[0] || 'http://localhost:3000';

    const amountPaisa = Math.round(params.totalNpr * 100);
    if (!Number.isFinite(amountPaisa) || amountPaisa < 100) {
      throw new BadRequestException('Minimum order total for PayBridge payment is Rs. 1.00');
    }

    const session = await client.checkout.create(
      {
        amount: amountPaisa,
        currency: 'NPR',
        returnUrl: `${frontendUrl}/checkout/paybridge-return?orderId=${params.orderId}`,
        cancelUrl: `${frontendUrl}/checkout?cancelled=1`,
        metadata: {
          orderId: String(params.orderId),
          orderNumber: params.orderNumber,
        },
        customer: {
          name: params.shippingAddress.fullName,
          phone: params.shippingAddress.phone,
          address: {
            line1: params.shippingAddress.street,
            city: params.shippingAddress.city,
            state: params.shippingAddress.state,
            postalCode: params.shippingAddress.postalCode,
            country: params.shippingAddress.country || 'Nepal',
          },
        },
      },
      `checkout-${params.orderNumber}`,
    );

    return {
      sessionId: session.id,
      checkoutUrl: session.checkout_url,
    };
  }

  retrieveSession(sessionId: string) {
    const client = this.getClient();
    return client.checkout.retrieve(sessionId);
  }
}
