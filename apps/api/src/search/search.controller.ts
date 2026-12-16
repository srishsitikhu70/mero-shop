import { Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Permissions } from '../rbac/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../rbac/guards/permissions.guard.js';
import { SearchService } from './search.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post('reindex')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @Permissions('products:write')
  reindexProducts() {
    return this.searchService.reindexAll();
  }
}
