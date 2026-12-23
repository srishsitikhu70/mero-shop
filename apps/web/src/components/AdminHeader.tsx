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
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          {onMenuClick && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0 lg:hidden"
              onClick={onMenuClick}
              aria-label="Toggle admin sidebar"
            >
              <Menu className="h-4 w-4" />
            </Button>
          )}
          <div className="flex min-w-0 items-center gap-2">
            <ShieldCheck className="h-5 w-5 shrink-0 text-zinc-900 dark:text-zinc-100" />
            <span className="truncate whitespace-nowrap text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Admin Portal
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden sm:block">
            <ThemeSwitcher scope="admin" />
          </div>
          <Link
            href="/"
            className="hidden items-center gap-1.5 whitespace-nowrap text-xs font-medium text-zinc-600 hover:text-zinc-900 md:inline-flex dark:text-zinc-300 dark:hover:text-zinc-100"
          >
            Storefront
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
          {user && (
            <>
              <Badge variant="secondary" className="hidden whitespace-nowrap sm:inline-flex">
                {user.role}
              </Badge>
              <span className="hidden max-w-44 truncate text-sm text-zinc-600 xl:inline dark:text-zinc-400">
                {user.email}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLogout}
                aria-label="Sign out"
                className="shrink-0 whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
