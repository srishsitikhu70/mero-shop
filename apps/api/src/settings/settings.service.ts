import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export interface StoreSettingsDto {
  storeName: string;
  storeDescription: string;
  logoUrl: string | null;
  updatedAt: string | null;
}

export interface UpdateStoreSettingsInput {
  storeName?: string;
  storeDescription?: string;
  logoUrl?: string | null;
}

export const DEFAULT_STORE_SETTINGS = {
  storeName: 'Mero Shop',
  storeDescription:
    'Your everyday online storefront built for Nepal — straightforward pricing in Nepalese Rupees, reliable delivery, and flexible checkout.',
  logoUrl: null,
} as const;

const STORE_SETTINGS_ID = 1;

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSettings(): Promise<StoreSettingsDto> {
    const existing = await this.prisma.storeSetting.findUnique({
      where: { id: STORE_SETTINGS_ID },
    });

    if (!existing) {
      return {
        storeName: DEFAULT_STORE_SETTINGS.storeName,
        storeDescription: DEFAULT_STORE_SETTINGS.storeDescription,
        logoUrl: DEFAULT_STORE_SETTINGS.logoUrl,
        updatedAt: null,
      };
    }

    return {
      storeName: existing.storeName,
      storeDescription: existing.storeDescription,
      logoUrl: existing.logoUrl,
      updatedAt: existing.updatedAt.toISOString(),
    };
  }

  async updateSettings(input: UpdateStoreSettingsInput): Promise<StoreSettingsDto> {
    const current = await this.getSettings();

    const storeName =
      input.storeName !== undefined ? input.storeName.trim() : current.storeName;
    if (!storeName) {
      throw new BadRequestException('Store name is required');
    }
    if (storeName.length > 80) {
      throw new BadRequestException('Store name must be 80 characters or fewer');
    }

    const storeDescription =
      input.storeDescription !== undefined
        ? input.storeDescription.trim()
        : current.storeDescription;
    if (!storeDescription) {
      throw new BadRequestException('Store description is required');
    }
    if (storeDescription.length > 320) {
      throw new BadRequestException('Store description must be 320 characters or fewer');
    }

    let logoUrl = current.logoUrl;
    if (input.logoUrl !== undefined) {
      const normalized = input.logoUrl?.trim() ?? '';
      if (!normalized) {
        logoUrl = null;
      } else {
        if (!/^https?:\/\/\S+$/i.test(normalized) && !normalized.startsWith('/')) {
          throw new BadRequestException(
            'Logo URL must be a valid http(s) URL or relative path',
          );
        }
        logoUrl = normalized;
      }
    }

    const saved = await this.prisma.storeSetting.upsert({
      where: { id: STORE_SETTINGS_ID },
      create: {
        id: STORE_SETTINGS_ID,
        storeName,
        storeDescription,
        logoUrl,
      },
      update: {
        storeName,
        storeDescription,
        logoUrl,
      },
    });

    return {
      storeName: saved.storeName,
      storeDescription: saved.storeDescription,
      logoUrl: saved.logoUrl,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }
}
