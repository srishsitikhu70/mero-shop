import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { OrdersController } from './orders.controller.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';
import { CodPaymentStrategy } from './payment/cod-payment.strategy.js';
import { PayBridgePaymentStrategy } from './payment/paybridge-payment.strategy.js';
import { PaymentStrategyRegistry } from './payment/payment-strategy.registry.js';

@Module({
  imports: [AuthModule],
  controllers: [OrdersController],
  providers: [
    OrdersService,
    OrdersRepository,
    CodPaymentStrategy,
    PayBridgePaymentStrategy,
    PaymentStrategyRegistry,
  ],
  exports: [OrdersService, OrdersRepository],
})
export class OrdersModule {}
