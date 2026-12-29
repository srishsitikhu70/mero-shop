import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { SettingsRepository } from './settings.repository.js';
import { DEFAULT_STORE_SETTINGS, SettingsService } from './settings.service.js';

function makeRepository(overrides?: {
  findById?: ReturnType<typeof vi.fn>;
  upsert?: ReturnType<typeof vi.fn>;
}): SettingsRepository {
  return {
    findById: overrides?.findById ?? vi.fn().mockResolvedValue(null),
    upsert: overrides?.upsert ?? vi.fn(),
  } as unknown as SettingsRepository;
}

describe('SettingsService', () => {
  it('returns default settings when no database record exists', async () => {
    const service = new SettingsService(makeRepository());
    const result = await service.getSettings();
    expect(result).toEqual({
      ...DEFAULT_STORE_SETTINGS,
      updatedAt: null,
    });
  });

  it('rejects empty store name or invalid logo URL', async () => {
    const service = new SettingsService(makeRepository());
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
    const service = new SettingsService(makeRepository({ upsert }));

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
