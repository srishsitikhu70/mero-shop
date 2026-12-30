'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, useSyncExternalStore } from 'react';
import { useQuery } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Banknote, CheckCircle2, CreditCard, MapPin, Ticket } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { Loader } from '@/components/Loader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { listAddresses } from '@/lib/auth';
import { formatCurrency } from '@/lib/currency';
import { calculateVoucherDiscount, fetchMyVouchers } from '@/lib/vouchers';
import {
  checkoutOrder,
  guestCheckoutOrder,
  type Order,
  type PaymentMethodOption,
} from '@/lib/orders';
import {
  checkoutSchema,
  shippingAddressRequiredSchema,
  type CheckoutFormValues,
} from '@/schemas/order.schema';
import { useCartStore } from '@/store/cart';

export default function CheckoutPage() {
  return (
    <Suspense fallback={<Loader label="Loading checkout..." className="py-20" />}>
      <CheckoutContent />
    </Suspense>
  );
}

const emptySubscribe = () => () => {};

function CheckoutContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { items, clearLocalCart } = useCartStore();

  const [selectedAddressOverride, setSelectedAddressOverride] = useState<number | 'new' | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodOption>('COD');
  const [selectedVoucherCode, setSelectedVoucherCode] = useState<string>('');
  const nowMs = useSyncExternalStore(emptySubscribe, () => Date.now(), () => 0);
  const [guestOrder, setGuestOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wasCancelled = searchParams.get('cancelled') === '1';

  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { isSubmitting, errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      street: '',
      city: '',
      state: '',
      postalCode: '',
      deliveryNotes: '',
    },
  });

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: listAddresses,
    enabled: Boolean(user),
  });

  const myVouchersQuery = useQuery({
    queryKey: ['vouchers', 'my'],
    queryFn: fetchMyVouchers,
    enabled: Boolean(user),
  });

  const addresses = addressesQuery.data ?? [];
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const selectedAddressId: number | 'new' = user
    ? selectedAddressOverride ?? defaultAddress?.id ?? 'new'
    : 'new';
  const setSelectedAddressId = setSelectedAddressOverride;

  const usableVouchers = (myVouchersQuery.data ?? []).filter((claim) => {
    if (claim.usedAt || !claim.voucher.isActive) return false;
    if (nowMs > 0 && claim.expiresAt && new Date(claim.expiresAt).getTime() <= nowMs) {
      return false;
    }
    if (
      nowMs > 0 &&
      claim.voucher.expiresAt &&
      new Date(claim.voucher.expiresAt).getTime() <= nowMs
    ) {
      return false;
    }
    return true;
  });

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const selectedVoucherClaim = usableVouchers.find((c) => c.voucher.code === selectedVoucherCode);
  const voucherEligible =
    selectedVoucherClaim && subtotal >= Number(selectedVoucherClaim.voucher.minOrder);
  const voucherDiscount =
    selectedVoucherClaim && voucherEligible
      ? calculateVoucherDiscount(selectedVoucherClaim.voucher, subtotal)
      : 0;
  const discountedSubtotal = Math.max(0, subtotal - voucherDiscount);
  const shippingFee = discountedSubtotal >= 100 || subtotal === 0 ? 0 : 5;
  const total = discountedSubtotal + shippingFee;

  async function onSubmit(values: CheckoutFormValues) {
    if (items.length === 0) return;

    setError(null);
    if (selectedAddressId === 'new') {
      const parsed = shippingAddressRequiredSchema.safeParse(values);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path[0] as keyof CheckoutFormValues | undefined;
          if (field) {
            setFieldError(field, { message: issue.message });
          }
        }
        return;
      }
    }
    try {
      const shippingAddressPayload = {
        fullName: values.fullName,
        phone: values.phone,
        street: values.street,
        city: values.city,
        state: values.state,
        postalCode: values.postalCode,
        country: 'Nepal',
      };

      if (!user) {
        const order = await guestCheckoutOrder({
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
          shippingAddress: shippingAddressPayload,
          deliveryNotes: values.deliveryNotes.trim() || undefined,
          paymentMethod,
        });
        if (paymentMethod === 'PAYBRIDGE' && order.checkoutUrl) {
          window.location.assign(order.checkoutUrl);
          return;
        }
        clearLocalCart();
        setGuestOrder(order);
        return;
      }

      const order = await checkoutOrder({
        addressId: selectedAddressId !== 'new' ? selectedAddressId : undefined,
        shippingAddress: selectedAddressId === 'new' ? shippingAddressPayload : undefined,
        deliveryNotes: values.deliveryNotes.trim() || undefined,
        paymentMethod,
        voucherCode: selectedVoucherClaim && voucherEligible ? selectedVoucherClaim.voucher.code : undefined,
      });
      if (paymentMethod === 'PAYBRIDGE' && order.checkoutUrl) {
        window.location.assign(order.checkoutUrl);
        return;
      }
      clearLocalCart();
      router.replace(`/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    }
  }

  return (
    <div className="bg-zinc-50">

      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Checkout</h1>

        {wasCancelled && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            PayBridge payment was cancelled. You can try again or choose Cash on Delivery.
          </div>
        )}

        {!authLoading && !user && !guestOrder && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-600">
            <span>
              Checking out as a <strong className="text-zinc-900">guest</strong>. Fill in your
              name and delivery address below.
            </span>
            <Link href="/login" className="font-medium text-zinc-900 hover:underline">
              Sign in to use saved addresses &rarr;
            </Link>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {guestOrder ? (
          <div className="mt-8 space-y-6 rounded-2xl border border-zinc-200 bg-white p-8">
            <div className="flex items-start gap-3 border-b border-zinc-100 pb-6">
              <CheckCircle2 className="mt-0.5 h-7 w-7 text-emerald-600" />
              <div>
                <h2 className="text-2xl font-bold text-zinc-900">
                  Order {guestOrder.orderNumber} Placed
                </h2>
                <p className="mt-1 text-sm text-zinc-600">
                  Status: <span className="font-semibold text-zinc-900">{guestOrder.orderStatus}</span>{' '}
                  · Payment:{' '}
                  <span className="font-semibold text-zinc-900">
                    {guestOrder.paymentMethod} ({guestOrder.paymentStatus})
                  </span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Shipping Address
                </h3>
                <p className="mt-2 text-sm text-zinc-700">
                  {guestOrder.shippingAddress.fullName}
                  <br />
                  {guestOrder.shippingAddress.street}
                  <br />
                  {guestOrder.shippingAddress.city}, {guestOrder.shippingAddress.state}{' '}
                  {guestOrder.shippingAddress.postalCode}
                  <br />
                  Phone: {guestOrder.shippingAddress.phone}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Order Total
                </h3>
                <p className="mt-2 text-2xl font-bold text-zinc-900">
                  {formatCurrency(guestOrder.total)}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Save your order number ({guestOrder.orderNumber}) for delivery reference.
                </p>
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-4">
              <Link
                href="/products"
                className="inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
              >
                Continue shopping
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <p className="text-base font-medium text-zinc-900">Your cart is empty</p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Browse catalog
            </Link>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <section className="rounded-2xl border border-zinc-200 bg-white p-6">
                <div className="flex items-center gap-2">
                  <MapPin className="h-5 w-5 text-zinc-700" />
                  <h2 className="text-lg font-semibold text-zinc-900">Shipping Address</h2>
                </div>

                {addresses.length > 0 && (
                  <div className="mt-4 space-y-2">
                    {addresses.map((addr) => (
                      <label
                        key={addr.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 ${
                          selectedAddressId === addr.id
                            ? 'border-zinc-900 bg-zinc-50'
                            : 'border-zinc-200'
                        }`}
                      >
                        <input
                          type="radio"
                          name="addressId"
                          checked={selectedAddressId === addr.id}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="mt-1"
                        />
                        <div className="text-sm">
                          <p className="font-semibold text-zinc-900">
                            {addr.label} — {addr.fullName}
                          </p>
                          <p className="text-zinc-600">
                            {addr.street}, {addr.city}, {addr.state} {addr.postalCode} ·{' '}
                            {addr.phone}
                          </p>
                        </div>
                      </label>
                    ))}

                    <label
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm font-medium ${
                        selectedAddressId === 'new'
                          ? 'border-zinc-900 bg-zinc-50'
                          : 'border-zinc-200'
                      }`}
                    >
                      <input
                        type="radio"
                        name="addressId"
                        checked={selectedAddressId === 'new'}
                        onChange={() => setSelectedAddressId('new')}
                      />
                      <span>Use a different shipping address</span>
                    </label>
                  </div>
                )}

                {selectedAddressId === 'new' && (
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-fullName">Full Name</Label>
                      <Input
                        id="checkout-fullName"
                        type="text"
                        placeholder="Enter your full name"
                        {...register('fullName')}
                      />
                      {errors.fullName && (
                        <p className="text-xs text-red-600">{errors.fullName.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-phone">Phone Number</Label>
                      <Input
                        id="checkout-phone"
                        type="tel"
                        placeholder="Enter your phone number"
                        {...register('phone')}
                      />
                      {errors.phone && (
                        <p className="text-xs text-red-600">{errors.phone.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="checkout-street">Street Address</Label>
                      <Input
                        id="checkout-street"
                        type="text"
                        placeholder="Enter your street address"
                        {...register('street')}
                      />
                      {errors.street && (
                        <p className="text-xs text-red-600">{errors.street.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-city">City</Label>
                      <Input
                        id="checkout-city"
                        type="text"
                        placeholder="Enter your city"
                        {...register('city')}
                      />
                      {errors.city && (
                        <p className="text-xs text-red-600">{errors.city.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-state">State / Province</Label>
                      <Input
                        id="checkout-state"
                        type="text"
                        placeholder="Enter your state / province"
                        {...register('state')}
                      />
                      {errors.state && (
                        <p className="text-xs text-red-600">{errors.state.message}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="checkout-postalCode">Postal Code</Label>
                      <Input
                        id="checkout-postalCode"
                        type="text"
                        placeholder="Enter your postal code"
                        {...register('postalCode')}
                      />
                      {errors.postalCode && (
                        <p className="text-xs text-red-600">{errors.postalCode.message}</p>
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-4 space-y-1.5">
                  <Label className="text-xs uppercase tracking-wide text-zinc-500">
                    Delivery Notes (optional)
                  </Label>
                  <Textarea
                    rows={2}
                    placeholder="Landmark, preferred delivery time, or gate code..."
                    {...register('deliveryNotes')}
                  />
                </div>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-zinc-900">Payment Method</h2>
                <div className="mt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('COD')}
                    className={`flex w-full items-start justify-between rounded-xl border-2 p-4 text-left transition ${
                      paymentMethod === 'COD'
                        ? 'border-emerald-600 bg-emerald-50/40'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Banknote className="mt-0.5 h-6 w-6 text-emerald-700" />
                      <div>
                        <h3 className="text-base font-semibold text-zinc-900">
                          Cash on Delivery (COD)
                        </h3>
                        <p className="mt-1 text-sm text-zinc-600">
                          Pay in cash directly to the courier upon delivery.
                        </p>
                      </div>
                    </div>
                    {paymentMethod === 'COD' && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('PAYBRIDGE')}
                    className={`flex w-full items-start justify-between rounded-xl border-2 p-4 text-left transition ${
                      paymentMethod === 'PAYBRIDGE'
                        ? 'border-indigo-600 bg-indigo-50/40'
                        : 'border-zinc-200 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <CreditCard className="mt-0.5 h-6 w-6 text-indigo-700" />
                      <div>
                        <h3 className="text-base font-semibold text-zinc-900">
                          PayBridge Online Payment
                        </h3>
                        <p className="mt-1 text-sm text-zinc-600">
                          Pay securely online via PayBridge (eSewa, Khalti, cards &amp; wallets).
                        </p>
                      </div>
                    </div>
                    {paymentMethod === 'PAYBRIDGE' && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-indigo-700" />
                    )}
                  </button>
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-zinc-900">Order Summary</h2>
              <ul className="mt-4 divide-y divide-zinc-100 text-sm">
                {items.map((item) => (
                  <li key={item.variantId} className="flex justify-between gap-4 py-2.5">
                    <span className="text-zinc-700">
                      {item.quantity} × {item.productName} ({item.variantName})
                    </span>
                    <span className="shrink-0 whitespace-nowrap font-medium text-zinc-900">
                      {formatCurrency(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              {user && (
                <div className="mt-4 border-t border-zinc-100 pt-4">
                  <div className="flex items-center justify-between text-xs font-medium text-zinc-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Ticket className="h-3.5 w-3.5" />
                      Voucher
                    </span>
                    <Link href="/vouchers" className="text-zinc-500 hover:text-zinc-900 hover:underline">
                      Collect more
                    </Link>
                  </div>
                  {usableVouchers.length > 0 ? (
                    <div className="mt-2 space-y-1.5">
                      {usableVouchers.map((claim) => {
                        const minOrder = Number(claim.voucher.minOrder);
                        const eligible = subtotal >= minOrder;
                        const active = selectedVoucherCode === claim.voucher.code;
                        return (
                          <button
                            key={claim.id}
                            type="button"
                            disabled={!eligible}
                            onClick={() =>
                              setSelectedVoucherCode(active ? '' : claim.voucher.code)
                            }
                            className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition ${
                              active
                                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                                : eligible
                                  ? 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-zinc-400'
                                  : 'cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-400 opacity-60'
                            }`}
                          >
                            <span className="font-mono font-semibold">{claim.voucher.code}</span>
                            <span>
                              {eligible
                                ? claim.voucher.type === 'PERCENT'
                                  ? `-${Number(claim.voucher.value)}%`
                                  : `-${formatCurrency(claim.voucher.value)}`
                                : `Min ${formatCurrency(minOrder)}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-zinc-500">No vouchers collected yet.</p>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                {voucherDiscount > 0 && selectedVoucherClaim && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Voucher ({selectedVoucherClaim.voucher.code})</span>
                    <span>-{formatCurrency(voucherDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-100 pt-2 text-base font-bold text-zinc-900">
                  <span>Total ({paymentMethod === 'PAYBRIDGE' ? 'PayBridge' : 'COD'})</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>

              <Button type="submit" disabled={isSubmitting} size="lg" className="mt-6 w-full">
                {paymentMethod === 'PAYBRIDGE' ? (
                  <CreditCard className="h-4 w-4" />
                ) : (
                  <Banknote className="h-4 w-4" />
                )}
                {isSubmitting
                  ? paymentMethod === 'PAYBRIDGE'
                    ? 'Redirecting to PayBridge...'
                    : 'Placing COD Order...'
                  : paymentMethod === 'PAYBRIDGE'
                    ? 'Pay with PayBridge'
                    : 'Place COD Order'}
              </Button>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
