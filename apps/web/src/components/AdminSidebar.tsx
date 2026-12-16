'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FolderTree,
  LayoutDashboard,
  Package,
  Shield,
  ShoppingCart,
  Store,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { cn } from '@/lib/utils';

interface NavGroup {
  label: string;
  items: Array<{
    href: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    exact?: boolean;
    permission?: string;
  }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'General',
    items: [
      {
        href: '/admin',
        label: 'Dashboard',
        icon: LayoutDashboard,
        exact: true,
        permission: 'dashboard:read',
      },
      { href: '/admin/orders', label: 'Orders', icon: ShoppingCart, permission: 'orders:read' },
    ],
  },
  {
    label: 'Product Management',
    items: [
      { href: '/admin/products', label: 'Products', icon: Package, permission: 'products:read' },
      {
        href: '/admin/categories',
        label: 'Categories',
        icon: FolderTree,
        permission: 'categories:write',
      },
    ],
  },
  {
    label: 'User Management',
    items: [
      { href: '/admin/users', label: 'Users', icon: Users, permission: 'users:read' },
      {
        href: '/admin/customers',
        label: 'Customers',
        icon: UserCheck,
        permission: 'customers:read',
      },
      { href: '/admin/roles', label: 'Roles', icon: Shield, permission: 'roles:read' },
    ],
  },
];

export function AdminSidebar({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();
  const { hasPermission } = useAuth();

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
  })).filter((group) => group.items.length > 0);

  const content = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
        <Link
          href="/admin"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-zinc-900"
        >
          <Store className="h-5 w-5" />
          Mero Shop
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {group.label}
            </p>
            <ul className="mt-2 space-y-1">
              {group.items.map((item) => {
                const active = item.exact
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={onClose} />
          <aside className="relative z-50 w-64 max-w-[80vw] border-r border-zinc-200 bg-white shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
