import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { PaymentMethod } from '../../generated/prisma/enums.js';
import { CodPaymentStrategy } from './cod-payment.strategy.js';
import { PayBridgePaymentStrategy } from './paybridge-payment.strategy.js';
import type { PaymentStrategy } from './payment.strategy.js';

@Injectable()
export class PaymentStrategyRegistry {
  private readonly strategies: Map<PaymentMethod, PaymentStrategy>;

  constructor(
    codStrategy: CodPaymentStrategy,
    @Optional() payBridgeStrategy?: PayBridgePaymentStrategy,
  ) {
    this.strategies = new Map([[codStrategy.method, codStrategy]]);
    if (payBridgeStrategy) {
      this.strategies.set(payBridgeStrategy.method, payBridgeStrategy);
    }
  }

  getStrategy(method: PaymentMethod): PaymentStrategy {
    const strategy = this.strategies.get(method);
    if (!strategy) {
      throw new BadRequestException(`Unsupported payment method: ${method}`);
    }
    return strategy;
  }
}
