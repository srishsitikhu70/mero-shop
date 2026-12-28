'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Eye, Pencil, Trash2 } from 'lucide-react';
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
import {
  deleteUserByAdmin,
  listUsers,
  updateUserByAdmin,
  type AuthUser,
} from '@/lib/auth';
import { editCustomerSchema, type EditCustomerFormValues } from '@/schemas/user.schema';

export default function AdminCustomersPage() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [viewingCustomer, setViewingCustomer] = useState<AuthUser | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<AuthUser | null>(null);
  const [deletingCustomer, setDeletingCustomer] = useState<AuthUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const editForm = useForm<EditCustomerFormValues>({
    resolver: zodResolver(editCustomerSchema),
  });

  const customersQuery = useQuery({
    queryKey: ['admin', 'customers'],
    queryFn: () => listUsers('CUSTOMER'),
  });

  const customers = customersQuery.data ?? [];
  const loading = customersQuery.isLoading;
  const error =
    mutationError ??
    (customersQuery.error instanceof Error
      ? customersQuery.error.message
      : customersQuery.error
        ? 'Failed to load customers'
        : null);

  function openEditDialog(customer: AuthUser) {
    setModalError(null);
    setEditingCustomer(customer);
    editForm.reset({
      name: customer.name ?? '',
      isActive: customer.isActive,
    });
  }

  async function handleUpdateCustomer(values: EditCustomerFormValues) {
    if (!editingCustomer) return;
    setMutationError(null);
    setModalError(null);
    try {
      const updated = await updateUserByAdmin(editingCustomer.id, {
        name: values.name,
        isActive: values.isActive,
      });
      queryClient.setQueryData<AuthUser[]>(['admin', 'customers'], (prev) =>
        prev ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated],
      );
      setEditingCustomer(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to update customer');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCustomer) return;
    setMutationError(null);
    setDeleting(true);
    try {
      await deleteUserByAdmin(deletingCustomer.id);
      queryClient.setQueryData<AuthUser[]>(['admin', 'customers'], (prev) =>
        prev ? prev.filter((c) => c.id !== deletingCustomer.id) : [],
      );
      setDeletingCustomer(null);
    } catch (err) {
      setMutationError(err instanceof Error ? err.message : 'Failed to delete customer');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Customers</h1>
        <p className="mt-1 text-sm text-zinc-600">
          View registered storefront customers and manage their account status.
        </p>
      </div>

      <StatusAlert message={error} />

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : customers.length === 0 ? (
          <p className="text-sm text-zinc-500">No registered customers found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="whitespace-nowrap py-2 pr-4">Name</th>
                  <th className="whitespace-nowrap py-2 pr-4">Email</th>
                  <th className="whitespace-nowrap py-2 pr-4">Phone</th>
                  <th className="whitespace-nowrap py-2 pr-4">Status</th>
                  <th className="whitespace-nowrap py-2 pr-4">Joined</th>
                  <th className="whitespace-nowrap py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="whitespace-nowrap py-3 pr-4 font-medium text-zinc-900">
                      {c.name ?? '—'}
                    </td>
                    <td className="py-3 pr-4 text-zinc-600">{c.email}</td>
                    <td className="whitespace-nowrap py-3 pr-4 text-zinc-600">{c.phone ?? '—'}</td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <Badge variant={c.isActive ? 'success' : 'secondary'}>
                        {c.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-zinc-500">
                      {new Date(c.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingCustomer(c)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(c)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingCustomer(c)}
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
        open={viewingCustomer !== null}
        onOpenChange={(open) => {
          if (!open) setViewingCustomer(null);
        }}
      >
        <DialogContent onClose={() => setViewingCustomer(null)}>
          <DialogHeader>
            <DialogTitle>{viewingCustomer?.name ?? 'Customer Details'}</DialogTitle>
            <DialogDescription>{viewingCustomer?.email}</DialogDescription>
          </DialogHeader>

          {viewingCustomer && (
            <div className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <div>
                  <p className="text-xs text-zinc-500">Phone</p>
                  <p className="font-semibold text-zinc-900">{viewingCustomer.phone ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Status</p>
                  <p className="font-semibold text-zinc-900">
                    {viewingCustomer.isActive ? 'Active' : 'Inactive'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Joined</p>
                  <p className="font-medium text-zinc-700">
                    {new Date(viewingCustomer.createdAt).toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">Updated</p>
                  <p className="font-medium text-zinc-700">
                    {new Date(viewingCustomer.updatedAt).toLocaleString()}
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setViewingCustomer(null)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingCustomer !== null}
        onOpenChange={(open) => {
          if (!open) setEditingCustomer(null);
        }}
      >
        <DialogContent onClose={() => setEditingCustomer(null)}>
          <DialogHeader>
            <DialogTitle>Edit Customer</DialogTitle>
            <DialogDescription>
              Update profile details for {editingCustomer?.email}.
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={editForm.handleSubmit(handleUpdateCustomer)} className="mt-4 space-y-4">
            <StatusAlert message={modalError} />
            <div className="space-y-1.5">
              <Label htmlFor="edit-customer-name">Name</Label>
              <Input
                id="edit-customer-name"
                type="text"
                {...editForm.register('name')}
              />
              {editForm.formState.errors.name && (
                <p className="text-xs text-red-600">{editForm.formState.errors.name.message}</p>
              )}
            </div>

            <Label htmlFor="edit-customer-active" className="flex items-center gap-2 font-normal">
              <Checkbox id="edit-customer-active" {...editForm.register('isActive')} />
              Active account
            </Label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingCustomer(null)}>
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
        open={deletingCustomer !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingCustomer(null);
        }}
        title="Delete Customer"
        description={
          <>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-zinc-900">{deletingCustomer?.email}</span>? This
            action cannot be undone.
          </>
        }
        confirmLabel="Delete Customer"
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
