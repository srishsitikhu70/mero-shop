'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Banknote, DollarSign, Package, Plus } from 'lucide-react';
import { PortalHeader } from '@/components/PortalHeader';
import { RoleGuard } from '@/components/RoleGuard';
import {
  createAdminProduct,
  fetchAdminOrders,
  fetchAdminProducts,
  fetchAdminStats,
  markAdminOrderPayment,
  updateAdminOrderStatus,
  updateAdminProductStatus,
  updateAdminVariantStock,
  type AdminOrder,
  type AdminStats,
} from '@/lib/admin';
import {
  createStaffOrAdmin,
  listUsers,
  updateUserStatus,
  type AuthUser,
  type Role,
} from '@/lib/auth';
import { fetchCategories, formatPrice, type Category, type Product } from '@/lib/catalog';
import type { OrderStatus } from '@/lib/orders';

type AdminTab = 'orders' | 'inventory' | 'users';

const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'SHIPPED',
  SHIPPED: 'DELIVERED',
};

function AdminContent() {
  const [tab, setTab] = useState<AdminTab>('orders');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showProductModal, setShowProductModal] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState('49.00');
  const [prodCategoryId, setProdCategoryId] = useState<number>(1);
  const [prodImage, setProdImage] = useState('');
  const [varSku, setVarSku] = useState('');
  const [varName, setVarName] = useState('Standard');
  const [varStock, setVarStock] = useState('10');

  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRole, setUserRole] = useState<Role>('STAFF');

  async function reloadAll() {
    const [st, ords, prods, cats, usrs] = await Promise.all([
      fetchAdminStats(),
      fetchAdminOrders(),
      fetchAdminProducts(),
      fetchCategories(),
      listUsers(),
    ]);
    setStats(st);
    setOrders(ords);
    setProducts(prods);
    setCategories(cats);
    if (cats[0]) setProdCategoryId(cats[0].id);
    setUsers(usrs);
  }

  useEffect(() => {
    Promise.all([
      fetchAdminStats(),
      fetchAdminOrders(),
      fetchAdminProducts(),
      fetchCategories(),
      listUsers(),
    ])
      .then(([st, ords, prods, cats, usrs]) => {
        setStats(st);
        setOrders(ords);
        setProducts(prods);
        setCategories(cats);
        if (cats[0]) setProdCategoryId(cats[0].id);
        setUsers(usrs);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load admin data'))
      .finally(() => setLoading(false));
  }, []);

  async function handleAdvanceOrder(order: AdminOrder) {
    const nextStatus = NEXT_ORDER_STATUS[order.orderStatus];
    if (!nextStatus) return;
    setError(null);
    try {
      const updated = await updateAdminOrderStatus(order.id, nextStatus);
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setStats(await fetchAdminStats());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status');
    }
  }

  async function handleMarkCodPaid(orderId: number) {
    setError(null);
    try {
      const updated = await markAdminOrderPayment(orderId, 'PAID');
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setStats(await fetchAdminStats());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark COD paid');
    }
  }

  async function handleCreateProduct(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createAdminProduct({
        name: prodName,
        description: prodDesc,
        basePrice: Number(prodPrice),
        categoryId: prodCategoryId,
        images: prodImage.trim() ? [prodImage.trim()] : [],
        variants: [
          {
            sku: varSku,
            name: varName,
            price: Number(prodPrice),
            stock: Number(varStock),
          },
        ],
      });
      setShowProductModal(false);
      setProdName('');
      setProdDesc('');
      setVarSku('');
      await reloadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create product');
    }
  }

  async function handleUpdateStock(variantId: number, stock: number) {
    setError(null);
    try {
      await updateAdminVariantStock(variantId, stock);
      await reloadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update stock');
    }
  }

  async function handleToggleProductActive(product: Product) {
    setError(null);
    try {
      await updateAdminProductStatus(product.id, !product.isActive);
      await reloadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle product');
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await createStaffOrAdmin({
        email: userEmail,
        password: userPassword,
        name: userName,
        role: userRole,
      });
      setUserName('');
      setUserEmail('');
      setUserPassword('');
      setUsers(await listUsers());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user');
    }
  }

  async function handleToggleUserStatus(user: AuthUser) {
    setError(null);
    try {
      const updated = await updateUserStatus(user.id, !user.isActive);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status');
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <PortalHeader title="Admin Dashboard" />

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <span>Collected Revenue</span>
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">
              {formatPrice(stats?.collectedRevenue ?? 0)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">COD orders marked PAID</p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <span>Pending COD Revenue</span>
              <Banknote className="h-4 w-4 text-amber-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">
              {formatPrice(stats?.pendingCodRevenue ?? 0)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Awaiting courier collection</p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <span>Total Orders</span>
              <Package className="h-4 w-4 text-zinc-700" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{stats?.totalOrders ?? 0}</p>
            <p className="mt-1 text-xs text-zinc-500">All-time COD orders</p>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-zinc-500">
              <span>Low Stock Alerts</span>
              <AlertTriangle className="h-4 w-4 text-red-600" />
            </div>
            <p className="mt-2 text-2xl font-bold text-zinc-900">{stats?.lowStockCount ?? 0}</p>
            <p className="mt-1 text-xs text-zinc-500">Variants with ≤ 5 units</p>
          </div>
        </div>

        <div className="flex gap-2 border-b border-zinc-200">
          {(['orders', 'inventory', 'users'] as AdminTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`border-b-2 px-4 py-2.5 text-sm font-semibold capitalize transition ${
                tab === t
                  ? 'border-zinc-900 text-zinc-900'
                  : 'border-transparent text-zinc-500 hover:text-zinc-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="text-sm text-zinc-500">Loading dashboard...</p>
        ) : tab === 'orders' ? (
          <section className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-zinc-900">Orders & COD Collection</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                  <tr>
                    <th className="py-2 pr-4">Order</th>
                    <th className="py-2 pr-4">Customer</th>
                    <th className="py-2 pr-4">Total</th>
                    <th className="py-2 pr-4">Order Status</th>
                    <th className="py-2 pr-4">COD Payment</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-zinc-500">
                        No orders yet.
                      </td>
                    </tr>
                  ) : (
                    orders.map((order) => {
                      const nextStatus = NEXT_ORDER_STATUS[order.orderStatus];
                      return (
                        <tr key={order.id}>
                          <td className="py-3 pr-4 font-semibold text-zinc-900">
                            {order.orderNumber}
                          </td>
                          <td className="py-3 pr-4 text-zinc-600">{order.user.email}</td>
                          <td className="py-3 pr-4 font-medium text-zinc-900">
                            {formatPrice(order.total)}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-800">
                              {order.orderStatus}
                            </span>
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                order.paymentStatus === 'PAID'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : order.paymentStatus === 'FAILED'
                                    ? 'bg-red-50 text-red-700'
                                    : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {order.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex gap-2">
                              {nextStatus && (
                                <button
                                  type="button"
                                  onClick={() => void handleAdvanceOrder(order)}
                                  className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-50"
                                >
                                  Mark {nextStatus}
                                </button>
                              )}
                              {order.paymentStatus === 'PENDING' &&
                                order.orderStatus !== 'CANCELLED' && (
                                  <button
                                    type="button"
                                    onClick={() => void handleMarkCodPaid(order.id)}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                                  >
                                    Mark COD Paid
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        ) : tab === 'inventory' ? (
          <section className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowProductModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
              >
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-zinc-900">Products & Variants</h2>
              <div className="mt-4 space-y-4">
                {products.map((p) => (
                  <div key={p.id} className="rounded-xl border border-zinc-200 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-semibold text-zinc-900">{p.name}</h3>
                        <p className="text-xs text-zinc-500">
                          {p.category.name} · Base {formatPrice(p.basePrice)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleProductActive(p)}
                        className={`rounded-lg px-3 py-1 text-xs font-medium ${
                          p.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {p.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {p.variants.map((v) => (
                        <div
                          key={v.id}
                          className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-medium text-zinc-900">{v.name}</span>
                            <span className="ml-2 text-zinc-500">({v.sku})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-zinc-600">Stock: {v.stock}</span>
                            <button
                              type="button"
                              onClick={() => void handleUpdateStock(v.id, v.stock + 5)}
                              className="rounded border border-zinc-300 bg-white px-2 py-0.5 font-medium text-zinc-800 hover:bg-zinc-100"
                            >
                              +5
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="space-y-6">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-zinc-900">Create Staff or Admin</h2>
              <form
                onSubmit={handleCreateUser}
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
              >
                <input
                  type="text"
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Full name"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                />
                <input
                  type="email"
                  required
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="Email"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="Password (min 8)"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                />
                <div className="flex gap-2">
                  <select
                    value={userRole}
                    onChange={(e) => setUserRole(e.target.value as Role)}
                    className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                  >
                    <option value="STAFF">STAFF</option>
                    <option value="ADMIN">ADMIN</option>
                    <option value="CUSTOMER">CUSTOMER</option>
                  </select>
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
                  >
                    Add
                  </button>
                </div>
              </form>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-zinc-900">All Users</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
                    <tr>
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Email</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-2.5 pr-4 text-zinc-900">{u.name ?? '—'}</td>
                        <td className="py-2.5 pr-4 text-zinc-700">{u.email}</td>
                        <td className="py-2.5 pr-4 font-medium">{u.role}</td>
                        <td className="py-2.5 pr-4">{u.isActive ? 'Active' : 'Inactive'}</td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => void handleToggleUserStatus(u)}
                            className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>

      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-zinc-900">Add New Product</h2>
            <form onSubmit={handleCreateProduct} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Product name"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <textarea
                required
                rows={2}
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                placeholder="Description"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={prodCategoryId}
                  onChange={(e) => setProdCategoryId(Number(e.target.value))}
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  placeholder="Price"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                type="url"
                value={prodImage}
                onChange={(e) => setProdImage(e.target.value)}
                placeholder="Image URL (optional)"
                className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={varSku}
                  onChange={(e) => setVarSku(e.target.value)}
                  placeholder="Variant SKU"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={varName}
                  onChange={(e) => setVarName(e.target.value)}
                  placeholder="Variant name"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={varStock}
                  onChange={(e) => setVarStock(e.target.value)}
                  placeholder="Stock"
                  className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
                >
                  Create Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminContent />
    </RoleGuard>
  );
}
