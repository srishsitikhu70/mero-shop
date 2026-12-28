'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusAlert } from '@/components/StatusAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { Select } from '@/components/ui/select';
import {
  createStaffOrAdmin,
  deleteUserByAdmin,
  fetchRoles,
  listUsers,
  updateUserByAdmin,
  type AuthUser,
} from '@/lib/auth';
import {
  createUserSchema,
  editUserSchema,
  type CreateUserFormValues,
  type EditUserFormValues,
} from '@/schemas/user.schema';

type UserFormValues = CreateUserFormValues;

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [viewingUser, setViewingUser] = useState<AuthUser | null>(null);
  const [editingUser, setEditingUser] = useState<AuthUser | null>(null);
  const [deletingUser, setDeletingUser] = useState<AuthUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const userForm = useForm<UserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'STAFF',
    },
  });

  const editForm = useForm<EditUserFormValues>({
    resolver: zodResolver(editUserSchema),
  });

  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => listUsers(),
  });

  const rolesQuery = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: fetchRoles,
  });

  const users = (usersQuery.data ?? []).filter((u) => u.role !== 'CUSTOMER');
  const roles = (rolesQuery.data ?? []).filter((r) => r.name !== 'CUSTOMER');
  const loading = usersQuery.isLoading || rolesQuery.isLoading;
  const queryErr = usersQuery.error ?? rolesQuery.error;
  const error =
    mutationError ??
    (queryErr instanceof Error ? queryErr.message : queryErr ? 'Failed to load users' : null);
  const setError = setMutationError;

  async function handleCreateUser(values: UserFormValues) {
    setError(null);
    setModalError(null);
    try {
      await createStaffOrAdmin({
        email: values.email,
        password: values.password,
        name: values.name,
        role: values.role,
      });
      setCreateDialogOpen(false);
      userForm.reset({
        name: '',
        email: '',
        password: '',
        role: values.role,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create user');
    }
  }

  function openEditDialog(user: AuthUser) {
    setModalError(null);
    setEditingUser(user);
    editForm.reset({
      name: user.name ?? '',
      role: user.role,
      isActive: user.isActive,
    });
  }

  async function handleUpdateUser(values: EditUserFormValues) {
    if (!editingUser) return;
    setError(null);
    setModalError(null);
    try {
      const updated = await updateUserByAdmin(editingUser.id, {
        name: values.name,
        role: values.role,
        isActive: values.isActive,
      });
      queryClient.setQueryData<AuthUser[]>(['admin', 'users'], (prev) =>
        prev ? prev.map((u) => (u.id === updated.id ? updated : u)) : [updated],
      );
      setEditingUser(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update user');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingUser) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteUserByAdmin(deletingUser.id);
      queryClient.setQueryData<AuthUser[]>(['admin', 'users'], (prev) =>
        prev ? prev.filter((u) => u.id !== deletingUser.id) : [],
      );
      setDeletingUser(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete user');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Users</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Create staff and admin accounts and manage portal access.
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setModalError(null);
            setCreateDialogOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add User
        </Button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        {loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : users.length === 0 ? (
          <p className="text-sm text-zinc-500">No users found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 pr-4 font-medium text-zinc-900">{u.name ?? '—'}</td>
                    <td className="py-3 pr-4 text-zinc-700">{u.email}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="secondary">{u.role}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          u.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingUser(u)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(u)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={currentUser?.id === u.id}
                          onClick={() => setDeletingUser(u)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog
        open={viewingUser !== null}
        onOpenChange={(open) => {
          if (!open) setViewingUser(null);
        }}
      >
        <DialogContent onClose={() => setViewingUser(null)}>
          <DialogHeader>
            <DialogTitle>{viewingUser?.name ?? viewingUser?.email}</DialogTitle>
            <DialogDescription>{viewingUser?.email}</DialogDescription>
          </DialogHeader>

          {viewingUser && (
            <div className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <div>
                  <p className="text-xs text-zinc-500">Role</p>
                  <p className="font-semibold text-zinc-900">{viewingUser.role}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Status</p>
                  <p className="font-semibold text-zinc-900">
                    {viewingUser.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Phone</p>
                <p className="text-zinc-800">{viewingUser.phone ?? '—'}</p>
              </div>
              <div>
                <p className="text-xs text-zinc-500">Created</p>
                <p className="text-zinc-800">
                  {new Date(viewingUser.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setViewingUser(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent onClose={() => setCreateDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>Create User</DialogTitle>
            <DialogDescription>
              Assign a role to the new user account.
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={userForm.handleSubmit(handleCreateUser)} className="mt-4 space-y-4">
            <StatusAlert message={modalError} />
            <div className="space-y-1.5">
              <Label htmlFor="user-name">Full Name</Label>
              <Input
                id="user-name"
                type="text"
                placeholder="Enter full name"
                {...userForm.register('name')}
              />
              {userForm.formState.errors.name && (
                <p className="text-xs text-red-600">{userForm.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-email">Email</Label>
              <Input
                id="user-email"
                type="email"
                placeholder="Enter email address"
                {...userForm.register('email')}
              />
              {userForm.formState.errors.email && (
                <p className="text-xs text-red-600">{userForm.formState.errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-password">Password (min. 8 characters)</Label>
              <PasswordInput
                id="user-password"
                placeholder="Enter your password"
                {...userForm.register('password')}
              />
              {userForm.formState.errors.password && (
                <p className="text-xs text-red-600">
                  {userForm.formState.errors.password.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="user-role">Role</Label>
              <Select
                id="user-role"
                className="w-full"
                {...userForm.register('role')}
                disabled={roles.length === 0 || currentUser?.id === editingUser?.id}
              >
                {roles.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.label}
                  </option>
                ))}
              </Select>
              {userForm.formState.errors.role && (
                <p className="text-xs text-red-600">{userForm.formState.errors.role.message}</p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={userForm.formState.isSubmitting || roles.length === 0}
              >
                {userForm.formState.isSubmitting ? 'Creating...' : 'Create User'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingUser !== null}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null);
        }}
      >
        <DialogContent onClose={() => setEditingUser(null)}>
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>{editingUser?.email}</DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={editForm.handleSubmit(handleUpdateUser)} className="mt-4 space-y-4">
            <StatusAlert message={modalError} />
            <div className="space-y-1.5">
              <Label htmlFor="edit-user-name">Full Name</Label>
              <Input id="edit-user-name" type="text" {...editForm.register('name')} />
              {editForm.formState.errors.name && (
                <p className="text-xs text-red-600">{editForm.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-user-role">Role</Label>
              <Select
                id="edit-user-role"
                className="w-full"
                {...editForm.register('role')}
                disabled={roles.length === 0 || currentUser?.id === editingUser?.id}
              >
                {roles.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.label}
                  </option>
                ))}
              </Select>
              {editForm.formState.errors.role && (
                <p className="text-xs text-red-600">{editForm.formState.errors.role.message}</p>
              )}
            </div>

            <Label htmlFor="edit-user-active" className="flex items-center gap-2 font-normal">
              <Checkbox
                id="edit-user-active"
                disabled={currentUser?.id === editingUser?.id}
                {...editForm.register('isActive')}
              />
              Account is active
            </Label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingUser !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingUser(null);
        }}
        title="Delete User"
        description={
          <>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-zinc-900">{deletingUser?.email}</span>? This
            action cannot be undone.
          </>
        }
        confirmLabel="Delete User"
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
