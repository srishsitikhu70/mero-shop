import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class SearchRepository {
  constructor(private readonly prisma: PrismaService) {}

  findAllProductsWithCategory() {
    return this.prisma.product.findMany({
      include: { category: true },
    });
  }
}
