import { describe, expect, it, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { DEFAULT_STORE_SETTINGS, SettingsService } from './settings.service.js';

function makePrisma(overrides?: {
  findUnique?: ReturnType<typeof vi.fn>;
  upsert?: ReturnType<typeof vi.fn>;
}): PrismaService {
  return {
    storeSetting: {
      findUnique: overrides?.findUnique ?? vi.fn().mockResolvedValue(null),
      upsert: overrides?.upsert ?? vi.fn(),
    },
  } as unknown as PrismaService;
}

describe('SettingsService', () => {
  it('returns default settings when no database record exists', async () => {
    const service = new SettingsService(makePrisma());
    const result = await service.getSettings();
    expect(result).toEqual({
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: null,
    });
  });

  it('rejects empty store name or invalid logo URL', async () => {
    const service = new SettingsService(makePrisma());
    await expect(service.updateSettings({ storeName: '   ' })).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.updateSettings({ logoUrl: 'javascript:alert(1)' })).rejects.toThrow(
      BadRequestException,
    );
  });

  it('upserts valid store settings', async () => {
    const now = new Date('2026-12-27T07:00:00.000Z');
    const upsert = vi.fn().mockResolvedValue({
      id: 1,
      storeName: 'Kathmandu Goods',
      storeDescription: 'Quality essentials delivered fast.',
      logoUrl: 'https://res.cloudinary.com/demo/image/upload/logo.png',
      updatedAt: now,
    });
    const service = new SettingsService(makePrisma({ upsert }));

    const result = await service.updateSettings({
      storeName: '  Kathmandu Goods  ',
      storeDescription: '  Quality essentials delivered fast.  ',
      logoUrl: 'https://res.cloudinary.com/demo/image/upload/logo.png',
    });

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      storeName: 'Kathmandu Goods',
      storeDescription: 'Quality essentials delivered fast.',
      logoUrl: 'https://res.cloudinary.com/demo/image/upload/logo.png',
      updatedAt: now.toISOString(),
    });
  });
});
