import { api } from '@/lib/api';

export interface StoreSettings {
  storeName: string;
  storeDescription: string;
  logoUrl: string | null;
  updatedAt: string | null;
}

export interface UpdateStoreSettingsPayload {
  storeName: string;
  storeDescription: string;
  logoUrl: string | null;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'Mero Shop',
  storeDescription:
    'Your everyday online storefront built for Nepal — straightforward pricing in Nepalese Rupees, reliable delivery, and flexible checkout.',
  logoUrl: null,
  updatedAt: null,
};

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const { data } = await api.get<StoreSettings>('/settings');
  return data;
}

export async function updateStoreSettings(
  payload: UpdateStoreSettingsPayload,
): Promise<StoreSettings> {
  const { data } = await api.patch<StoreSettings>('/settings', payload);
  return data;
}
