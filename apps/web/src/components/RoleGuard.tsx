'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { getRoleHomePath, type Role } from '@/lib/auth';

interface RoleGuardProps {
  allowedRoles?: Role[];
  requiredPermissions?: string[];
  children: ReactNode;
}

export function RoleGuard({
  allowedRoles,
  requiredPermissions,
  children,
}: RoleGuardProps) {
  const { user, loading, hasPermission } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-600">
        Loading session...
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const roleAllowed = !allowedRoles || allowedRoles.includes(user.role);
  const permsAllowed =
    !requiredPermissions || requiredPermissions.every((perm) => hasPermission(perm));

  if (!roleAllowed || !permsAllowed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-zinc-50 p-6 text-center">
        <h1 className="text-xl font-semibold text-zinc-900">Access Denied</h1>
        <p className="text-sm text-zinc-600">
          Your role (<span className="font-medium">{user.role}</span>) does not have access to this
          portal.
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

  return <>{children}</>;
}
