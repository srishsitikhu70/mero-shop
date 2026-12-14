'use client';

import { useEffect, useState } from 'react';
import { PortalHeader } from '@/components/PortalHeader';
import { RoleGuard } from '@/components/RoleGuard';
import { listUsers, type AuthUser } from '@/lib/auth';

function StaffContent() {
  const [customers, setCustomers] = useState<AuthUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listUsers('CUSTOMER')
      .then(setCustomers)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load customers'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-zinc-50">
      <PortalHeader title="Staff Portal" />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-zinc-900">Customer Directory</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Staff and administrators can view registered customer accounts.
          </p>

          {error && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <p className="mt-6 text-sm text-zinc-500">Loading customers...</p>
          ) : (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="py-2 pr-4">Name</th>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {customers.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-4 text-zinc-500">
                        No customers registered yet.
                      </td>
                    </tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.id}>
                        <td className="py-2.5 pr-4 text-zinc-900">{c.name ?? '—'}</td>
                        <td className="py-2.5 pr-4 text-zinc-700">{c.email}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                              c.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-zinc-100 text-zinc-600'
                            }`}
                          >
                            {c.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function StaffPage() {
  return (
    <RoleGuard allowedRoles={['STAFF', 'ADMIN']}>
      <StaffContent />
    </RoleGuard>
  );
}
