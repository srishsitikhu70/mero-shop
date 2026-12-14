import { PaymentMethod, PaymentStatus } from '../../generated/prisma/enums.js';

export interface PaymentInitiationResult {
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
}

export interface PaymentStrategy {
  readonly method: PaymentMethod;
  initiate(amount: number): PaymentInitiationResult;
}
