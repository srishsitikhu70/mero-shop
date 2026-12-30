import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import {
  OrdersService,
  type CheckoutDto,
  type GuestCheckoutDto,
} from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post('guest-checkout')
  guestCheckout(@Body() body: GuestCheckoutDto) {
    return this.ordersService.guestCheckout(body);
  }

  @Post('paybridge/verify')
  verifyPayBridge(@Body() body: { orderId: number; sessionId?: string }) {
    return this.ordersService.verifyPayBridgePayment(Number(body?.orderId), body?.sessionId);
  }

  @Post('checkout')
  @UseGuards(SessionAuthGuard)
  checkout(@CurrentUser() user: AuthenticatedUser, @Body() body: CheckoutDto) {
    return this.ordersService.checkout(user.sub, body);
  }

  @Get()
  @UseGuards(SessionAuthGuard)
  listMyOrders(@CurrentUser() user: AuthenticatedUser) {
    return this.ordersService.listMyOrders(user.sub);
  }

  @Get('track')
  trackOrder(
    @Query('orderNumber') orderNumber: string,
    @Query('phone') phone: string,
  ) {
    return this.ordersService.trackGuestOrder(orderNumber, phone);
  }

  @Get(':id')
  @UseGuards(SessionAuthGuard)
  getMyOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.ordersService.getMyOrder(user.sub, id);
  }

  @Post(':id/cancel')
  @UseGuards(SessionAuthGuard)
  cancelOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.ordersService.cancelOrder(user.sub, id);
  }
}
