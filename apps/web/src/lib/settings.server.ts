'use cache';

import { cacheLife } from 'next/cache';
import { API_URL } from '@/lib/api';
import { DEFAULT_STORE_SETTINGS, type StoreSettings } from '@/lib/settings';

export async function getCachedStoreSettings(): Promise<StoreSettings> {
  cacheLife('minutes');
  try {
    const response = await fetch(`${API_URL}/settings`);
    if (!response.ok) {
      return DEFAULT_STORE_SETTINGS;
    }
    const data = (await response.json()) as Partial<StoreSettings>;
    return {
      storeName: data.storeName?.trim() || DEFAULT_STORE_SETTINGS.storeName,
      storeDescription:
        data.storeDescription?.trim() || DEFAULT_STORE_SETTINGS.storeDescription,
      logoUrl: data.logoUrl ?? null,
      updatedAt: data.updatedAt ?? null,
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}
