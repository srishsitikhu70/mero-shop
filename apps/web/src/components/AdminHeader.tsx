'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ExternalLink, LogOut, Menu, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function AdminHeader({ onMenuClick }: { onMenuClick?: () => void }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white">
      <div className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {onMenuClick && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={onMenuClick}
              aria-label="Toggle admin sidebar"
            >
              <Menu className="h-4 w-4" />
            </Button>
          )}
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-zinc-900" />
            <span className="text-base font-semibold text-zinc-900">Admin Portal</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeSwitcher scope="admin" />
          <Link
            href="/"
            className="hidden items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 sm:inline-flex"
          >
            Storefront
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {user && (
            <>
              <Badge variant="secondary">{user.role}</Badge>
              <span className="hidden text-sm text-zinc-600 md:inline">{user.email}</span>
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
