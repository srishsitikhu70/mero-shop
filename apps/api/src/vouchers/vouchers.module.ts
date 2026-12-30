import { Global, Module } from '@nestjs/common';
import { VouchersController } from './vouchers.controller.js';
import { VouchersRepository } from './vouchers.repository.js';
import { VouchersService } from './vouchers.service.js';

@Global()
@Module({
  controllers: [VouchersController],
  providers: [VouchersRepository, VouchersService],
  exports: [VouchersRepository, VouchersService],
})
export class VouchersModule {}
