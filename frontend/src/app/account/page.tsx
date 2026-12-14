'use client';

import { useAuth } from '@/components/AuthProvider';
import { PortalHeader } from '@/components/PortalHeader';
import { RoleGuard } from '@/components/RoleGuard';

function AccountContent() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-zinc-50">
      <PortalHeader title="Customer Account" />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-zinc-900">Welcome, {user?.name ?? user?.email}</h1>
          <p className="mt-1 text-sm text-zinc-600">
            You are signed in as a <span className="font-medium">{user?.role}</span>.
          </p>

          <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Email</dt>
              <dd className="mt-1 text-sm text-zinc-900">{user?.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Role</dt>
              <dd className="mt-1 text-sm text-zinc-900">{user?.role}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Status</dt>
              <dd className="mt-1 text-sm text-zinc-900">
                {user?.isActive ? 'Active' : 'Inactive'}
              </dd>
            </div>
          </dl>
        </div>
      </main>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER', 'STAFF', 'ADMIN']}>
      <AccountContent />
    </RoleGuard>
  );
}
