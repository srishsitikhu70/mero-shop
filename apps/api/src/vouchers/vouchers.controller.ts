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
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { SessionAuthGuard } from '../auth/guards/session-auth.guard.js';
import { Role } from '../generated/prisma/enums.js';
import type { CreateVoucherDto, UpdateVoucherDto } from './dto/vouchers.dto.js';
import { VouchersService } from './vouchers.service.js';

@Controller()
export class VouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Get('vouchers')
  @UseGuards(SessionAuthGuard)
  listAvailable(@CurrentUser() user: AuthenticatedUser) {
    return this.vouchersService.listAvailableForUser(user.sub);
  }

  @Get('vouchers/my')
  @UseGuards(SessionAuthGuard)
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.vouchersService.listMyVouchers(user.sub);
  }

  @Post('vouchers/:id/collect')
  @UseGuards(SessionAuthGuard)
  collect(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.vouchersService.collectVoucher(user.sub, id);
  }

  @Get('admin/vouchers')
  @UseGuards(SessionAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listAllForAdmin() {
    return this.vouchersService.listAllForAdmin();
  }

  @Post('admin/vouchers')
  @UseGuards(SessionAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  create(@Body() body: CreateVoucherDto) {
    return this.vouchersService.create(body);
  }

  @Patch('admin/vouchers/:id')
  @UseGuards(SessionAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateVoucherDto,
  ) {
    return this.vouchersService.update(id, body);
  }

  @Delete('admin/vouchers/:id')
  @UseGuards(SessionAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.vouchersService.remove(id);
  }
}
