'use client';

import { useEffect, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  DEFAULT_STORE_SETTINGS,
  fetchStoreSettings,
  type StoreSettings,
} from '@/lib/settings';

export const STORE_SETTINGS_QUERY_KEY = ['store-settings'] as const;

export function StoreSettingsProvider({
  initialSettings = DEFAULT_STORE_SETTINGS,
  children,
}: {
  initialSettings?: StoreSettings;
  children: ReactNode;
}) {
  const { data: settings = initialSettings } = useQuery({
    queryKey: STORE_SETTINGS_QUERY_KEY,
    queryFn: fetchStoreSettings,
    placeholderData: initialSettings,
  });

  useEffect(() => {
    if (!settings.storeName) return;
    document.title = settings.storeName;

    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta && settings.storeDescription) {
      descriptionMeta.setAttribute('content', settings.storeDescription);
    }

    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = settings.logoUrl || '/logo.svg';
    }
  }, [settings.storeName, settings.storeDescription, settings.logoUrl]);

  return children;
}

export function useStoreSettingsQuery(): {
  settings: StoreSettings;
  isLoading: boolean;
} {
  const { data, isLoading } = useQuery({
    queryKey: STORE_SETTINGS_QUERY_KEY,
    queryFn: fetchStoreSettings,
  });

  return {
    settings: data ?? DEFAULT_STORE_SETTINGS,
    isLoading,
  };
}

export function useStoreSettings(): StoreSettings {
  return useStoreSettingsQuery().settings;
}
