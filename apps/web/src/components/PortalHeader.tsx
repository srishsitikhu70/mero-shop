'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, Store } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function PortalHeader({ title }: { title: string }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold text-zinc-900"
          >
            <Store className="h-5 w-5" />
            X-Commerce
          </Link>
          <span className="text-zinc-300">/</span>
          <span className="text-sm font-medium text-zinc-700">{title}</span>
        </div>

        <div className="flex items-center gap-3">
          {user && (
            <>
              <Badge variant="secondary">{user.role}</Badge>
              <span className="hidden text-sm text-zinc-600 sm:inline">{user.email}</span>
              <Button type="button" variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
