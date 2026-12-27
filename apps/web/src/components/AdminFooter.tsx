'use client';

import { useStoreSettings } from '@/components/StoreSettingsProvider';

export function AdminFooter() {
  const { storeName } = useStoreSettings();

  return (
    <footer className="mt-auto border-t border-zinc-200 bg-white px-6 py-4">
      <div className="flex flex-col items-center justify-between gap-2 text-xs text-zinc-500 sm:flex-row">
        <span>{storeName} Admin Console</span>
        <span>All currency amounts in Rs. &middot; &copy; {new Date().getFullYear()}</span>
      </div>
    </footer>
  );
}
