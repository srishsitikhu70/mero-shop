'use client';

import { useSyncExternalStore } from 'react';
import { useStoreSettings } from '@/components/StoreSettingsProvider';

const emptySubscribe = () => () => {};

export function AdminFooter() {
  const { storeName } = useStoreSettings();
  const year = useSyncExternalStore(
    emptySubscribe,
    () => new Date().getFullYear(),
    () => 2026,
  );

  return (
    <footer className="mt-auto border-t border-zinc-200 bg-white px-6 py-4">
      <div className="flex flex-col items-center justify-between gap-2 text-xs text-zinc-500 sm:flex-row">
        <span>{storeName} Admin Console</span>
        <span>All currency amounts in Rs. &middot; &copy; {year}</span>
      </div>
    </footer>
  );
}
