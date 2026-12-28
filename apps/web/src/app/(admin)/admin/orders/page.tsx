'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Eye, Pencil, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormatCurrency } from '@/components/FormatCurrency';
import { TableSkeleton } from '@/components/ui/skeleton';
import { StatusAlert } from '@/components/StatusAlert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import {
  deleteAdminOrder,
  fetchAdminOrders,
  markAdminOrderPayment,
  updateAdminOrderStatus,
  type AdminOrder,
} from '@/lib/admin';
import type { OrderStatus } from '@/lib/orders';
import { editOrderSchema, type EditOrderFormValues } from '@/schemas/order.schema';

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [viewingOrder, setViewingOrder] = useState<AdminOrder | null>(null);
  const [editingOrder, setEditingOrder] = useState<AdminOrder | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<AdminOrder | null>(null);
  const [deleting, setDeleting] = useState(false);

  const editForm = useForm<EditOrderFormValues>({
    resolver: zodResolver(editOrderSchema),
  });

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders'],
    queryFn: fetchAdminOrders,
  });

  const orders = ordersQuery.data ?? [];
  const loading = ordersQuery.isLoading;
  const error =
    mutationError ??
    (ordersQuery.error instanceof Error
      ? ordersQuery.error.message
      : ordersQuery.error
        ? 'Failed to load orders'
        : null);
  const setError = setMutationError;

  async function loadOrders() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] }),
    ]);
  }

  function openEditDialog(order: AdminOrder) {
    setModalError(null);
    setEditingOrder(order);
    editForm.reset({
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
    });
  }

  async function handleSaveOrder(values: EditOrderFormValues) {
    if (!editingOrder) return;
    setError(null);
    setModalError(null);
    let currentOrder = editingOrder;
    try {
      if (values.orderStatus !== currentOrder.orderStatus) {
        currentOrder = await updateAdminOrderStatus(currentOrder.id, values.orderStatus);
        setEditingOrder(currentOrder);
      }
      if (values.paymentStatus !== currentOrder.paymentStatus) {
        await markAdminOrderPayment(currentOrder.id, values.paymentStatus);
      }
      setEditingOrder(null);
      await loadOrders();
    } catch (err) {
      await loadOrders();
      setModalError(err instanceof Error ? err.message : 'Failed to update order');
    }
  }

  async function handleConfirmDelete() {
    if (!deletingOrder) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteAdminOrder(deletingOrder.id);
      setDeletingOrder(null);
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete order');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Orders</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Track customer orders, advance fulfillment status, and manage payment status.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-zinc-200 bg-white p-6">
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : orders.length === 0 ? (
          <p className="text-sm text-zinc-500">No orders yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="whitespace-nowrap py-2 pr-4">Order</th>
                  <th className="whitespace-nowrap py-2 pr-4">Customer</th>
                  <th className="whitespace-nowrap py-2 pr-4">Total</th>
                  <th className="whitespace-nowrap py-2 pr-4">Order Status</th>
                  <th className="whitespace-nowrap py-2 pr-4">Payment</th>
                  <th className="whitespace-nowrap py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td className="whitespace-nowrap py-3 pr-4 font-medium text-zinc-900">
                      {order.orderNumber}
                    </td>
                    <td className="py-3 pr-4 text-zinc-700">
                      {order.user
                        ? order.user.name || order.user.email
                        : `${order.shippingAddress.fullName} (Guest)`}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 font-semibold text-zinc-900">
                      <FormatCurrency value={order.total} />
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <span className="inline-flex whitespace-nowrap rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-800">
                        {order.orderStatus}
                      </span>
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          order.paymentStatus === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700'
                            : order.paymentStatus === 'FAILED'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {order.paymentMethod === 'PAYBRIDGE' ? 'PayBridge' : 'COD'} ·{' '}
                        {order.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setViewingOrder(order)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditDialog(order)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingOrder(order)}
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
        open={viewingOrder !== null}
        onOpenChange={(open) => {
          if (!open) setViewingOrder(null);
        }}
      >
        <DialogContent className="max-w-xl" onClose={() => setViewingOrder(null)}>
          <DialogHeader>
            <DialogTitle>Order {viewingOrder?.orderNumber}</DialogTitle>
            <DialogDescription>
              {viewingOrder?.user
                ? `Customer: ${viewingOrder.user.name ?? viewingOrder.user.email} (${viewingOrder.user.email})`
                : `Guest: ${viewingOrder?.shippingAddress.fullName ?? ''} (${viewingOrder?.shippingAddress.phone ?? ''})`}
            </DialogDescription>
          </DialogHeader>

          {viewingOrder && (
            <div className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <div>
                  <p className="text-xs text-zinc-500">Order Status</p>
                  <p className="font-semibold text-zinc-900">{viewingOrder.orderStatus}</p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500">
                    {viewingOrder.paymentMethod === 'PAYBRIDGE' ? 'PayBridge Payment' : 'COD Payment'}
                  </p>
                  <p className="font-semibold text-zinc-900">{viewingOrder.paymentStatus}</p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase text-zinc-500">Shipping Address</p>
                <p className="mt-1 text-zinc-800">
                  {viewingOrder.shippingAddress.fullName} &middot; {viewingOrder.shippingAddress.phone}
                </p>
                <p className="text-zinc-600">
                  {viewingOrder.shippingAddress.street}, {viewingOrder.shippingAddress.city},{' '}
                  {viewingOrder.shippingAddress.state} {viewingOrder.shippingAddress.postalCode}
                </p>
                {viewingOrder.deliveryNotes && (
                  <p className="mt-1 text-xs text-zinc-500">Notes: {viewingOrder.deliveryNotes}</p>
                )}
              </div>

              <div className="border-t border-zinc-100 pt-3">
                <p className="text-xs font-semibold uppercase text-zinc-500">Items</p>
                <ul className="mt-2 divide-y divide-zinc-100">
                  {viewingOrder.items.map((item) => (
                    <li key={item.id} className="flex justify-between py-2">
                      <span className="text-zinc-700">
                        {item.quantity} &times; {item.productName} ({item.variantName})
                      </span>
                      <span className="font-medium text-zinc-900">
                        <FormatCurrency value={Number(item.unitPrice) * item.quantity} />
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 font-bold text-zinc-900">
                  <span>Total</span>
                  <FormatCurrency value={viewingOrder.total} />
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setViewingOrder(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editingOrder !== null}
        onOpenChange={(open) => {
          if (!open) setEditingOrder(null);
        }}
      >
        <DialogContent onClose={() => setEditingOrder(null)}>
          <DialogHeader>
            <DialogTitle>Edit Order {editingOrder?.orderNumber}</DialogTitle>
            <DialogDescription>
              Update fulfillment and{' '}
              {editingOrder?.paymentMethod === 'PAYBRIDGE' ? 'PayBridge' : 'COD'} payment status.
            </DialogDescription>
          </DialogHeader>

          {editingOrder && (
            <form noValidate onSubmit={editForm.handleSubmit(handleSaveOrder)} className="mt-4 space-y-4">
              <StatusAlert message={modalError} />
              <div className="space-y-1.5">
                <Label htmlFor="edit-order-status">Order Status</Label>
                <Select
                  id="edit-order-status"
                  className="w-full"
                  {...editForm.register('orderStatus')}
                >
                  <option value={editingOrder.orderStatus}>{editingOrder.orderStatus}</option>
                  {VALID_TRANSITIONS[editingOrder.orderStatus].map((next) => (
                    <option key={next} value={next}>
                      {next}
                    </option>
                  ))}
                </Select>
                {editForm.formState.errors.orderStatus && (
                  <p className="text-xs text-red-600">
                    {editForm.formState.errors.orderStatus.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-payment-status">
                  {editingOrder.paymentMethod === 'PAYBRIDGE'
                    ? 'PayBridge Payment Status'
                    : 'COD Payment Status'}
                </Label>
                <Select
                  id="edit-payment-status"
                  className="w-full"
                  {...editForm.register('paymentStatus')}
                >
                  <option value="PENDING">PENDING</option>
                  <option value="PAID">PAID</option>
                  <option value="FAILED">FAILED</option>
                </Select>
                {editForm.formState.errors.paymentStatus && (
                  <p className="text-xs text-red-600">
                    {editForm.formState.errors.paymentStatus.message}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setEditingOrder(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={editForm.formState.isSubmitting}>
                  {editForm.formState.isSubmitting ? 'Saving...' : 'Save Changes'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deletingOrder !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingOrder(null);
        }}
        title="Delete Order"
        description={
          <>
            Are you sure you want to delete order{' '}
            <span className="font-semibold text-zinc-900">{deletingOrder?.orderNumber}</span>?
            This action cannot be undone.
          </>
        }
        confirmLabel="Delete Order"
        loadingLabel="Deleting..."
        loading={deleting}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
