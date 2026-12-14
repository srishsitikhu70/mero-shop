import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { OrderStatus, PaymentStatus, Role } from '../generated/prisma/enums.js';
import {
  AdminService,
  type CreateAdminProductDto,
  type UpdateAdminProductDto,
} from './admin.service.js';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  getStats() {
    return this.adminService.getStats();
  }

  @Get('products')
  listProducts() {
    return this.adminService.listProducts();
  }

  @Post('products')
  createProduct(@Body() body: CreateAdminProductDto) {
    return this.adminService.createProduct(body);
  }

  @Patch('products/:id')
  updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAdminProductDto,
  ) {
    return this.adminService.updateProduct(id, body);
  }

  @Patch('variants/:id/stock')
  updateVariantStock(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { stock: number },
  ) {
    return this.adminService.updateVariantStock(id, body?.stock);
  }

  @Get('orders')
  listOrders() {
    return this.adminService.listOrders();
  }

  @Patch('orders/:id/status')
  updateOrderStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { orderStatus: OrderStatus },
  ) {
    return this.adminService.updateOrderStatus(id, body?.orderStatus);
  }

  @Patch('orders/:id/payment')
  updateOrderPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { paymentStatus: PaymentStatus },
  ) {
    return this.adminService.markOrderPaymentStatus(id, body?.paymentStatus);
  }
}
