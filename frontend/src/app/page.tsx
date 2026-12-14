'use client';

import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { getRoleHomePath } from '@/lib/auth';

export default function Home() {
  const { user, loading, logout } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-50 px-4">
      <main className="w-full max-w-xl rounded-2xl border border-zinc-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900">Mero Shop</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Role-based authentication for Customers, Staff, and Administrators.
        </p>

        {loading ? (
          <p className="mt-6 text-sm text-zinc-500">Checking session...</p>
        ) : user ? (
          <div className="mt-6 space-y-4 border-t border-zinc-100 pt-6">
            <p className="text-sm text-zinc-700">
              Signed in as <span className="font-medium text-zinc-900">{user.email}</span> (
              <span className="font-medium">{user.role}</span>)
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href={getRoleHomePath(user.role)}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                Open {user.role.toLowerCase()} portal
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap gap-3 border-t border-zinc-100 pt-6">
            <Link
              href="/login"
              className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Customer sign up
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
