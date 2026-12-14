import { Injectable } from '@nestjs/common';
import { PaymentMethod, PaymentStatus } from '../../generated/prisma/enums.js';
import type { PaymentInitiationResult, PaymentStrategy } from './payment.strategy.js';

@Injectable()
export class CodPaymentStrategy implements PaymentStrategy {
  readonly method = PaymentMethod.COD;

  initiate(_amount: number): PaymentInitiationResult {
    return {
      paymentMethod: PaymentMethod.COD,
      paymentStatus: PaymentStatus.PENDING,
    };
  }
}
