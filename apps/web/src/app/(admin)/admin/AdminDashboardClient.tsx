'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Banknote, DollarSign, Package, ShoppingCart, Users } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from 'recharts';
import { FormatCurrency } from '@/components/FormatCurrency';
import { DashboardSkeleton } from '@/components/ui/skeleton';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import { fetchAdminStats } from '@/lib/admin';

const revenueChartConfig = {
  collected: {
    label: 'Collected',
    color: '#10b981',
  },
  pending: {
    label: 'Pending Payments',
    color: '#f59e0b',
  },
} satisfies ChartConfig;

const ordersStatusChartConfig = {
  count: {
    label: 'Orders',
    color: '#18181b',
  },
} satisfies ChartConfig;

const STATUS_COLORS: Record<string, string> = {
  PENDING: '#f59e0b',
  CONFIRMED: '#3b82f6',
  SHIPPED: '#6366f1',
  DELIVERED: '#10b981',
  CANCELLED: '#ef4444',
};

export default function AdminDashboardClient() {
  const {
    data: stats = null,
    isLoading: loading,
    error: queryError,
  } = useQuery({
    queryKey: ['admin', 'stats'],
    queryFn: fetchAdminStats,
  });

  const error =
    queryError instanceof Error
      ? queryError.message
      : queryError
        ? 'Failed to load dashboard'
        : null;

  const revenueData = (stats?.revenueSeries ?? []).map((item) => ({
    ...item,
    label: new Date(`${item.date}T00:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    }),
  }));

  const statusData = (stats?.ordersByStatus ?? []).map((item) => ({
    status: item.status,
    count: item.count,
    fill: STATUS_COLORS[item.status] ?? '#18181b',
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Overview of revenue, orders, and low-stock inventory.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium uppercase text-zinc-500">
                <span>Collected Revenue</span>
                <DollarSign className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-900">
                <FormatCurrency value={stats?.collectedRevenue ?? 0} />
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium uppercase text-zinc-500">
                <span>Pending Payments</span>
                <Banknote className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-900">
                <FormatCurrency value={stats?.pendingCodRevenue ?? 0} />
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium uppercase text-zinc-500">
                <span>Total Orders</span>
                <Package className="h-4 w-4 text-zinc-700" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-900">{stats?.totalOrders ?? 0}</p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium uppercase text-zinc-500">
                <span>Low Stock Alerts</span>
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </div>
              <p className="mt-2 text-2xl font-bold text-zinc-900">{stats?.lowStockCount ?? 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="rounded-2xl border-zinc-200 shadow-none">
              <CardHeader>
                <CardTitle className="text-base">Revenue (Last 7 Days)</CardTitle>
                <CardDescription>
                  Daily collected payments vs. pending payment totals
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={revenueChartConfig} className="h-64 w-full">
                  <BarChart data={revenueData} accessibilityLayer>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis tickLine={false} axisLine={false} width={48} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar
                      dataKey="collected"
                      fill="var(--color-collected)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="pending"
                      fill="var(--color-pending)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-zinc-200 shadow-none">
              <CardHeader>
                <CardTitle className="text-base">Orders by Status</CardTitle>
                <CardDescription>
                  Current order distribution across fulfillment stages
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={ordersStatusChartConfig} className="h-64 w-full">
                  <BarChart data={statusData} accessibilityLayer>
                    <CartesianGrid vertical={false} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="status"
                      tickLine={false}
                      axisLine={false}
                      tickMargin={8}
                    />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {statusData.map((entry) => (
                        <Cell key={entry.status} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-zinc-900">Low Stock Variants</h2>
                <Link
                  href="/admin/products"
                  className="text-xs font-medium text-zinc-700 hover:text-zinc-900 hover:underline"
                >
                  Manage products
                </Link>
              </div>
              {stats?.lowStockVariants.length ? (
                <ul className="mt-4 divide-y divide-zinc-100 text-sm">
                  {stats.lowStockVariants.map((v) => (
                    <li key={v.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <p className="font-medium text-zinc-900">
                          {v.product.name} — {v.name}
                        </p>
                        <p className="text-xs text-zinc-500">SKU: {v.sku}</p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                        {v.stock} left
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-zinc-500">All variants are well stocked.</p>
              )}
            </section>

            <section className="rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-base font-semibold text-zinc-900">Quick Actions</h2>
              <div className="mt-4 space-y-2.5">
                <Link
                  href="/admin/orders"
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <ShoppingCart className="h-4 w-4 text-zinc-500" />
                  Manage Orders
                </Link>
                <Link
                  href="/admin/products"
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <Package className="h-4 w-4 text-zinc-500" />
                  Manage Products
                </Link>
                <Link
                  href="/admin/users"
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 px-4 py-3 text-sm font-medium text-zinc-800 hover:bg-zinc-50"
                >
                  <Users className="h-4 w-4 text-zinc-500" />
                  Manage Users &amp; Roles
                </Link>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
