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
import type { AuthenticatedUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import {
  CartService,
  type AddCartItemDto,
  type MergeCartDto,
  type UpdateCartItemDto,
} from './cart.service.js';

@Controller('cart')
@UseGuards(SessionAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  getCart(@CurrentUser() user: AuthenticatedUser) {
    return this.cartService.getCart(user.sub);
  }

  @Post('items')
  addItem(@CurrentUser() user: AuthenticatedUser, @Body() body: AddCartItemDto) {
    return this.cartService.addItem(user.sub, body);
  }

  @Patch('items/:variantId')
  updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('variantId', ParseIntPipe) variantId: number,
    @Body() body: UpdateCartItemDto,
  ) {
    return this.cartService.updateItemQuantity(user.sub, variantId, body);
  }

  @Delete('items/:variantId')
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('variantId', ParseIntPipe) variantId: number,
  ) {
    return this.cartService.removeItem(user.sub, variantId);
  }

  @Post('merge')
  mergeGuestCart(@CurrentUser() user: AuthenticatedUser, @Body() body: MergeCartDto) {
    return this.cartService.mergeGuestCart(user.sub, body);
  }
}
