import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class SettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: number) {
    return this.prisma.storeSetting.findUnique({ where: { id } });
  }

  upsert(
    id: number,
    data: {
      storeName: string;
      storeDescription: string;
      logoUrl: string | null;
    },
  ) {
    return this.prisma.storeSetting.upsert({
      where: { id },
      create: { id, ...data },
      update: data,
    });
  }
}
