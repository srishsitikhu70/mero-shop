'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { AdminFooter } from '@/components/AdminFooter';
import { AdminHeader } from '@/components/AdminHeader';
import { AdminSidebar } from '@/components/AdminSidebar';
import { useAuth } from '@/components/AuthProvider';
import { RoleGuard } from '@/components/RoleGuard';
import { getRoleHomePath } from '@/lib/auth';

const PORTAL_PERMISSIONS = [
  'dashboard:read',
  'orders:read',
  'products:read',
  'categories:write',
  'users:read',
  'customers:read',
  'roles:read',
];

function AdminShellInner({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, hasAnyPermission } = useAuth();

  if (user && user.role !== 'ADMIN' && !hasAnyPermission(PORTAL_PERMISSIONS)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-50 p-6 text-center">
        <h1 className="text-xl font-semibold text-zinc-900">Access Denied</h1>
        <p className="text-sm text-zinc-600">
          Your role (<span className="font-medium">{user.role}</span>) has no permissions assigned
          for this portal.
        </p>
        <Link
          href={getRoleHomePath(user.role)}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Go to your portal
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-zinc-50">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 p-4 sm:p-6">{children}</main>
        <AdminFooter />
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <RoleGuard allowedRoles={['ADMIN', 'STAFF']}>
      <AdminShellInner>{children}</AdminShellInner>
    </RoleGuard>
  );
}
