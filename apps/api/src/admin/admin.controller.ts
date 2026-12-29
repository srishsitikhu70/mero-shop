import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { Permissions } from '../rbac/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../rbac/guards/permissions.guard.js';
import {
  AdminService,
  type CreateAdminCategoryDto,
  type CreateAdminProductDto,
  type CreateAdminVariantDto,
  type UpdateAdminCategoryDto,
  type UpdateAdminProductDto,
} from './admin.service.js';

@Controller('admin')
@UseGuards(SessionAuthGuard, PermissionsGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @Permissions('dashboard:read')
  getStats() {
    return this.adminService.getStats();
  }

  @Get('products')
  @Permissions('products:read')
  listProducts() {
    return this.adminService.listProducts();
  }

  @Post('products')
  @Permissions('products:write')
  createProduct(@Body() body: CreateAdminProductDto) {
    return this.adminService.createProduct(body);
  }

  @Patch('products/:id')
  @Permissions('products:write')
  updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAdminProductDto,
  ) {
    return this.adminService.updateProduct(id, body);
  }

  @Delete('products/:id')
  @Permissions('products:write')
  deleteProduct(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteProduct(id);
  }

  @Patch('variants/:id/stock')
  @Permissions('products:write')
  updateVariantStock(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { stock: number },
  ) {
    return this.adminService.updateVariantStock(id, body?.stock);
  }

  @Post('products/:id/variants')
  @Permissions('products:write')
  createVariant(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: CreateAdminVariantDto,
  ) {
    return this.adminService.createVariant(id, body);
  }

  @Post('categories')
  @Permissions('categories:write')
  createCategory(@Body() body: CreateAdminCategoryDto) {
    return this.adminService.createCategory(body);
  }

  @Patch('categories/:id')
  @Permissions('categories:write')
  updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAdminCategoryDto,
  ) {
    return this.adminService.updateCategory(id, body);
  }

  @Delete('categories/:id')
  @Permissions('categories:write')
  deleteCategory(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteCategory(id);
  }

  @Get('orders')
  @Permissions('orders:read')
  listOrders() {
    return this.adminService.listOrders();
  }

  @Patch('orders/:id/status')
  @Permissions('orders:write')
  updateOrderStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { orderStatus: OrderStatus },
  ) {
    return this.adminService.updateOrderStatus(id, body?.orderStatus);
  }

  @Patch('orders/:id/payment')
  @Permissions('orders:write')
  updateOrderPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { paymentStatus: PaymentStatus },
  ) {
    return this.adminService.markOrderPaymentStatus(id, body?.paymentStatus);
  }

  @Delete('orders/:id')
  @Permissions('orders:write')
  deleteOrder(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteOrder(id);
  }
}
