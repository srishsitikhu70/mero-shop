'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Ticket } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { StatusAlert } from '@/components/StatusAlert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/currency';
import {
  collectVoucher,
  fetchAvailableVouchers,
  fetchMyVouchers,
} from '@/lib/vouchers';

const emptySubscribe = () => () => {};

export default function VouchersPage() {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const nowMs = useSyncExternalStore(emptySubscribe, () => Date.now(), () => 0);
  const [error, setError] = useState<string | null>(null);
  const [collectingId, setCollectingId] = useState<number | null>(null);

  const availableQuery = useQuery({
    queryKey: ['vouchers', 'available'],
    queryFn: fetchAvailableVouchers,
    enabled: Boolean(user),
  });

  const mineQuery = useQuery({
    queryKey: ['vouchers', 'my'],
    queryFn: fetchMyVouchers,
    enabled: Boolean(user),
  });

  async function handleCollect(voucherId: number) {
    setError(null);
    setCollectingId(voucherId);
    try {
      await collectVoucher(voucherId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vouchers', 'available'] }),
        queryClient.invalidateQueries({ queryKey: ['vouchers', 'my'] }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to collect voucher');
    } finally {
      setCollectingId(null);
    }
  }

  return (
    <div className="bg-zinc-50">
      <main className="mx-auto max-w-5xl px-6 py-10">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Vouchers</h1>
          <p className="mt-1.5 text-sm text-zinc-600">
            Collect vouchers and apply them at checkout to save on your orders.
          </p>
        </div>

        <StatusAlert message={error} className="mt-6" />

        {authLoading ? (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        ) : !user ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <Ticket className="mx-auto h-8 w-8 text-zinc-400" />
            <h2 className="mt-3 text-lg font-semibold text-zinc-900">
              Sign in to collect vouchers
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              New customers automatically receive a welcome voucher on sign up.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                href="/login"
                className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-xl border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Create account
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-8 space-y-10">
            <section>
              <h2 className="text-lg font-semibold text-zinc-900">Available to Collect</h2>
              {availableQuery.isLoading ? (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Skeleton className="h-36 rounded-2xl" />
                  <Skeleton className="h-36 rounded-2xl" />
                </div>
              ) : (availableQuery.data ?? []).length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">No vouchers available right now.</p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {(availableQuery.data ?? []).map((voucher) => (
                    <div
                      key={voucher.id}
                      className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-zinc-600">
                            {voucher.code}
                          </span>
                          {voucher.isNewUser && <Badge variant="secondary">New User</Badge>}
                        </div>
                        <h3 className="mt-2 text-lg font-bold text-zinc-900">{voucher.title}</h3>
                        {voucher.description && (
                          <p className="mt-1 text-sm text-zinc-600">{voucher.description}</p>
                        )}
                        <p className="mt-2 text-xs text-zinc-500">
                          {Number(voucher.minOrder) > 0
                            ? `Min order ${formatCurrency(voucher.minOrder)}`
                            : 'No minimum order'}
                          {voucher.validDays
                            ? ` · Valid ${voucher.validDays} ${voucher.validDays === 1 ? 'day' : 'days'} after claim`
                            : ''}
                          {voucher.expiresAt
                            ? ` · Ends ${new Date(voucher.expiresAt).toLocaleDateString()}`
                            : ''}
                        </p>
                      </div>

                      <div className="mt-4 flex justify-end">
                        {voucher.used ? (
                          <Badge variant="outline">Used</Badge>
                        ) : voucher.expired ? (
                          <Badge variant="outline">Expired</Badge>
                        ) : voucher.collected ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            Collected
                            {voucher.claimExpiresAt
                              ? ` · Exp ${new Date(voucher.claimExpiresAt).toLocaleDateString()}`
                              : ''}
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            loading={collectingId === voucher.id}
                            onClick={() => void handleCollect(voucher.id)}
                          >
                            Collect
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-lg font-semibold text-zinc-900">My Collected Vouchers</h2>
              {mineQuery.isLoading ? (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Skeleton className="h-28 rounded-2xl" />
                </div>
              ) : (mineQuery.data ?? []).length === 0 ? (
                <p className="mt-4 text-sm text-zinc-500">
                  You haven&apos;t collected any vouchers yet.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {(mineQuery.data ?? []).map((claim) => {
                    const effectiveExpiry = claim.expiresAt ?? claim.voucher.expiresAt;
                    const isExpired = Boolean(
                      nowMs > 0 && effectiveExpiry && new Date(effectiveExpiry).getTime() <= nowMs,
                    );
                    return (
                    <div
                      key={claim.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-zinc-700">
                          {claim.voucher.code}
                        </span>
                        <Badge variant={claim.usedAt || isExpired ? 'outline' : 'default'}>
                          {claim.usedAt ? 'Used' : isExpired ? 'Expired' : 'Ready to use'}
                        </Badge>
                      </div>
                      <h3 className="mt-2 font-semibold text-zinc-900">{claim.voucher.title}</h3>
                      <p className="mt-1 text-xs text-zinc-500">
                        {claim.voucher.type === 'PERCENT'
                          ? `${Number(claim.voucher.value)}% off`
                          : `${formatCurrency(claim.voucher.value)} off`}
                        {Number(claim.voucher.minOrder) > 0
                          ? ` · Min ${formatCurrency(claim.voucher.minOrder)}`
                          : ''}
                        {effectiveExpiry
                          ? ` · Expires ${new Date(effectiveExpiry).toLocaleDateString()}`
                          : ''}
                      </p>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
