'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Pencil, Plus, Ticket, Trash2 } from 'lucide-react';
import { StatusAlert } from '@/components/StatusAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency } from '@/lib/currency';
import {
  createAdminVoucher,
  deleteAdminVoucher,
  fetchAdminVouchers,
  updateAdminVoucher,
  type Voucher,
} from '@/lib/vouchers';
import { voucherSchema, type VoucherFormValues } from '@/schemas/voucher.schema';

const EMPTY_FORM: VoucherFormValues = {
  code: '',
  title: '',
  description: '',
  type: 'PERCENT',
  value: '10',
  minOrder: '0',
  maxDiscount: '',
  isNewUser: false,
  isActive: true,
  validDays: '7',
  expiresAt: '',
};

export default function AdminVouchersPage() {
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [deleting, setDeleting] = useState<Voucher | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const form = useForm<VoucherFormValues>({
    resolver: zodResolver(voucherSchema),
    defaultValues: EMPTY_FORM,
  });
  const selectedType = useWatch({ control: form.control, name: 'type' });

  const vouchersQuery = useQuery({
    queryKey: ['admin', 'vouchers'],
    queryFn: fetchAdminVouchers,
  });

  const vouchers = vouchersQuery.data ?? [];

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['admin', 'vouchers'] });
  }

  function openCreate() {
    setEditing(null);
    setModalError(null);
    form.reset(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(voucher: Voucher) {
    setEditing(voucher);
    setModalError(null);
    form.reset({
      code: voucher.code,
      title: voucher.title,
      description: voucher.description ?? '',
      type: voucher.type,
      value: String(voucher.value),
      minOrder: String(voucher.minOrder ?? 0),
      maxDiscount: voucher.maxDiscount !== null ? String(voucher.maxDiscount) : '',
      isNewUser: voucher.isNewUser,
      isActive: voucher.isActive,
      validDays: voucher.validDays !== null ? String(voucher.validDays) : '',
      expiresAt: voucher.expiresAt ? voucher.expiresAt.slice(0, 10) : '',
    });
    setDialogOpen(true);
  }

  async function handleSubmit(values: VoucherFormValues) {
    setModalError(null);
    const payload = {
      code: values.code.trim().toUpperCase(),
      title: values.title.trim(),
      description: values.description.trim() || undefined,
      type: values.type,
      value: Number(values.value),
      minOrder: values.minOrder.trim() ? Number(values.minOrder) : 0,
      maxDiscount:
        values.type === 'PERCENT' && values.maxDiscount.trim()
          ? Number(values.maxDiscount)
          : null,
      isNewUser: values.isNewUser,
      isActive: values.isActive,
      validDays: values.validDays.trim() ? Number(values.validDays) : null,
      expiresAt: values.expiresAt.trim() ? new Date(values.expiresAt).toISOString() : null,
    };

    try {
      if (editing) {
        await updateAdminVoucher(editing.id, payload);
      } else {
        await createAdminVoucher(payload);
      }
      setDialogOpen(false);
      await reload();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Unable to save voucher');
    }
  }

  async function handleConfirmDelete() {
    if (!deleting) return;
    setBusyDelete(true);
    setError(null);
    try {
      await deleteAdminVoucher(deleting.id);
      setDeleting(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete voucher');
    } finally {
      setBusyDelete(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Vouchers</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage collectible promo vouchers and automatic new-user rewards.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Voucher
        </Button>
      </div>

      <StatusAlert message={error} />

      <Card>
        <CardContent className="p-0">
          {vouchersQuery.isLoading ? (
            <div className="space-y-3 p-6">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : vouchers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Ticket className="h-8 w-8 text-zinc-400" />
              <p className="mt-3 text-sm font-medium text-zinc-700">No vouchers yet.</p>
              <Button variant="outline" size="sm" className="mt-4" onClick={openCreate}>
                Create your first voucher
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Title</th>
                    <th className="px-4 py-3 font-semibold">Discount</th>
                    <th className="px-4 py-3 font-semibold">Min Order</th>
                    <th className="px-4 py-3 font-semibold">Claim Expiry</th>
                    <th className="px-4 py-3 font-semibold">Claims</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {vouchers.map((voucher) => (
                    <tr key={voucher.id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-zinc-900">
                        {voucher.code}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900">{voucher.title}</div>
                        {voucher.isNewUser && (
                          <Badge variant="secondary" className="mt-1 text-[10px]">
                            New User Auto
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-zinc-700">
                        {voucher.type === 'PERCENT'
                          ? `${Number(voucher.value)}%${
                              voucher.maxDiscount
                                ? ` (max ${formatCurrency(voucher.maxDiscount)})`
                                : ''
                            }`
                          : formatCurrency(voucher.value)}
                      </td>
                      <td className="px-4 py-3 text-zinc-600">
                        {formatCurrency(voucher.minOrder)}
                      </td>
                      <td className="px-4 py-3 text-zinc-600">
                        {voucher.validDays ? `${voucher.validDays}d after claim` : '—'}
                      </td>
                      <td className="px-4 py-3 text-zinc-600">{voucher._count?.claims ?? 0}</td>
                      <td className="px-4 py-3">
                        <Badge variant={voucher.isActive ? 'default' : 'outline'}>
                          {voucher.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${voucher.code}`}
                            onClick={() => openEdit(voucher)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${voucher.code}`}
                            onClick={() => setDeleting(voucher)}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Voucher' : 'Create Voucher'}</DialogTitle>
            <DialogDescription>
              Configure promo code, discount value, and eligibility rules.
            </DialogDescription>
          </DialogHeader>

          <form noValidate onSubmit={form.handleSubmit(handleSubmit)} className="mt-4 space-y-4">
            <StatusAlert message={modalError} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="voucher-code">Code</Label>
                <Input
                  id="voucher-code"
                  placeholder="WELCOME10"
                  className="uppercase"
                  {...form.register('code')}
                />
                {form.formState.errors.code && (
                  <p className="text-xs text-red-600">{form.formState.errors.code.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="voucher-title">Title</Label>
                <Input
                  id="voucher-title"
                  placeholder="Welcome 10% Off"
                  {...form.register('title')}
                />
                {form.formState.errors.title && (
                  <p className="text-xs text-red-600">{form.formState.errors.title.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="voucher-desc">Description (optional)</Label>
              <Textarea id="voucher-desc" rows={2} {...form.register('description')} />
              {form.formState.errors.description && (
                <p className="text-xs text-red-600">{form.formState.errors.description.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="voucher-type">Type</Label>
                <Select id="voucher-type" className="w-full" {...form.register('type')}>
                  <option value="PERCENT">Percentage (%)</option>
                  <option value="FIXED">Fixed Amount (Rs.)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="voucher-value">
                  {selectedType === 'PERCENT' ? 'Percent (%)' : 'Amount (Rs.)'}
                </Label>
                <Input
                  id="voucher-value"
                  type="number"
                  step="0.01"
                  min={1}
                  {...form.register('value')}
                />
                {form.formState.errors.value && (
                  <p className="text-xs text-red-600">{form.formState.errors.value.message}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="voucher-min">Min Order (Rs.)</Label>
                <Input
                  id="voucher-min"
                  type="number"
                  min={0}
                  step="0.01"
                  {...form.register('minOrder')}
                />
                {form.formState.errors.minOrder && (
                  <p className="text-xs text-red-600">{form.formState.errors.minOrder.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="voucher-max">Max Discount (Rs., optional)</Label>
                <Input
                  id="voucher-max"
                  type="number"
                  min={0}
                  step="0.01"
                  disabled={selectedType !== 'PERCENT'}
                  {...form.register('maxDiscount')}
                />
                {form.formState.errors.maxDiscount && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.maxDiscount.message}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="voucher-valid-days">Valid Days After Claim</Label>
                <Input
                  id="voucher-valid-days"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  placeholder="e.g. 7"
                  {...form.register('validDays')}
                />
                {form.formState.errors.validDays && (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.validDays.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="voucher-expires">Campaign End Date (optional)</Label>
                <Input id="voucher-expires" type="date" {...form.register('expiresAt')} />
              </div>
            </div>

            <div className="flex flex-wrap gap-6 pt-1 text-sm">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" {...form.register('isNewUser')} />
                <span>Auto-give to new users</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" {...form.register('isActive')} />
                <span>Active</span>
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" loading={form.formState.isSubmitting}>
                {editing ? 'Save Changes' : 'Create Voucher'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleting)} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent onClose={() => setDeleting(null)}>
          <DialogHeader>
            <DialogTitle>Delete Voucher</DialogTitle>
            <DialogDescription>
              Delete <span className="font-mono font-semibold">{deleting?.code}</span>? This cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={busyDelete}
              onClick={() => void handleConfirmDelete()}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
