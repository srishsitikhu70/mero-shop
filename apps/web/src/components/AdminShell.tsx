'use client';

import { useState, type ReactNode } from 'react';
import { AdminFooter } from '@/components/AdminFooter';
import { AdminHeader } from '@/components/AdminHeader';
import { AdminSidebar } from '@/components/AdminSidebar';
import { RoleGuard } from '@/components/RoleGuard';

export function AdminShell({ children }: { children: ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div className="flex min-h-screen bg-zinc-50">
        <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminHeader onMenuClick={() => setSidebarOpen(true)} />
          <main className="flex-1 p-4 sm:p-6">{children}</main>
          <AdminFooter />
        </div>
      </div>
    </RoleGuard>
  );
}
