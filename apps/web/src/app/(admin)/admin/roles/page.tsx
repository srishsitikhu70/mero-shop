'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, KeyRound, Lock, Save, Shield } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  fetchPermissions,
  fetchRbacRoles,
  updateRolePermissions,
  type PermissionInfo,
  type Role,
  type RoleInfo,
} from '@/lib/auth';

const ADMIN_LOCKED_PERMS = new Set(['roles:read', 'roles:write']);

export default function AdminRolesPage() {
  const { user, refreshUser, hasPermission } = useAuth();
  const queryClient = useQueryClient();

  const [assigningRole, setAssigningRole] = useState<RoleInfo | null>(null);
  const [modalDraft, setModalDraft] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canWriteRoles = hasPermission('roles:write');

  const rolesQuery = useQuery({
    queryKey: ['rbac', 'roles'],
    queryFn: fetchRbacRoles,
  });

  const permissionsQuery = useQuery({
    queryKey: ['rbac', 'permissions'],
    queryFn: fetchPermissions,
  });

  const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
  const permissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);
  const loading = rolesQuery.isLoading || permissionsQuery.isLoading;
  const queryErr = rolesQuery.error ?? permissionsQuery.error;
  const error =
    mutationError ??
    (queryErr instanceof Error
      ? queryErr.message
      : queryErr
        ? 'Failed to load RBAC configuration'
        : null);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, PermissionInfo[]>();
    for (const perm of permissions) {
      const existing = groups.get(perm.group) ?? [];
      existing.push(perm);
      groups.set(perm.group, existing);
    }
    return Array.from(groups.entries());
  }, [permissions]);

  const openAssignDialog = (role: RoleInfo) => {
    setMutationError(null);
    setNotice(null);
    setAssigningRole(role);
    setModalDraft(new Set(role.permissions ?? []));
  };

  const togglePermission = (permKey: string) => {
    if (!canWriteRoles || !assigningRole) return;
    if (assigningRole.name === 'ADMIN' && ADMIN_LOCKED_PERMS.has(permKey)) return;

    setModalDraft((prev) => {
      const next = new Set(prev);
      if (next.has(permKey)) {
        next.delete(permKey);
      } else {
        next.add(permKey);
      }
      return next;
    });
  };

  const savePermissions = async () => {
    if (!assigningRole) return;
    const targetRole: Role = assigningRole.name;
    setSaving(true);
    setMutationError(null);
    setNotice(null);
    try {
      const updated = await updateRolePermissions(targetRole, Array.from(modalDraft));
      queryClient.setQueryData<RoleInfo[]>(['rbac', 'roles'], (prev) =>
        prev ? prev.map((r) => (r.name === targetRole ? updated : r)) : [updated],
      );
      if (user?.role === targetRole) {
        await refreshUser();
      }
      setNotice(`Updated permissions for ${updated.label}.`);
      setAssigningRole(null);
    } catch (err) {
      setMutationError(
        err instanceof Error ? err.message : `Failed to update ${targetRole} permissions`,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Roles &amp; RBAC</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Manage roles and assign granular permissions across the storefront and admin portal.
          </p>
        </div>
        <Link
          href="/admin/users"
          className="text-sm font-medium text-zinc-900 hover:underline"
        >
          Manage Users &rarr;
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Check className="h-4 w-4" />
          {notice}
        </div>
      )}

      {loading ? (
        <CardGridSkeleton count={3} className="md:grid-cols-2 lg:grid-cols-3" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {roles.map((role) => {
            const assignedCount = role.permissions?.length ?? 0;
            return (
              <div
                key={role.name}
                className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4 shrink-0 text-zinc-700" />
                      <h2 className="text-base font-semibold text-zinc-900">{role.label}</h2>
                    </div>
                    <Badge variant="secondary" className="shrink-0 whitespace-nowrap">
                      {role.name}
                    </Badge>
                  </div>
                  <p className="mt-3 text-sm text-zinc-600">{role.description}</p>
                </div>

                <div className="mt-6 space-y-3 border-t border-zinc-100 pt-3">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-500">
                    <span>
                      {role.userCount} {role.userCount === 1 ? 'user' : 'users'}
                    </span>
                    <span>
                      {assignedCount} / {permissions.length} permissions
                    </span>
                  </div>

                  {canWriteRoles && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openAssignDialog(role)}
                      className="w-full"
                    >
                      <KeyRound className="mr-1.5 h-3.5 w-3.5" />
                      Assign Permissions
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog
        open={assigningRole !== null}
        onOpenChange={(open) => {
          if (!open) setAssigningRole(null);
        }}
      >
        <DialogContent className="max-w-xl" onClose={() => setAssigningRole(null)}>
          <DialogHeader>
            <DialogTitle>Assign Permissions — {assigningRole?.label}</DialogTitle>
            <DialogDescription>
              Select which permissions are granted to the {assigningRole?.name} role. Core RBAC
              permissions on ADMIN are locked.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto pr-1">
            {groupedPermissions.map(([groupName, groupPerms]) => (
              <div key={groupName} className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {groupName}
                </p>
                <div className="space-y-2">
                  {groupPerms.map((perm) => {
                    const checked = modalDraft.has(perm.key);
                    const locked =
                      assigningRole?.name === 'ADMIN' && ADMIN_LOCKED_PERMS.has(perm.key);
                    return (
                      <label
                        key={perm.key}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canWriteRoles || locked}
                          onChange={() => togglePermission(perm.key)}
                          className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900 disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        <div className="flex-1">
                          <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                            <span>{perm.label}</span>
                            {locked && <Lock className="h-3 w-3 text-zinc-400" />}
                          </div>
                          <p className="text-xs text-zinc-500">
                            <code className="rounded bg-zinc-100 px-1 py-0.5 text-[11px] text-zinc-700">
                              {perm.key}
                            </code>{' '}
                            — {perm.description}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAssigningRole(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="button" onClick={savePermissions} disabled={saving}>
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Permissions'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
