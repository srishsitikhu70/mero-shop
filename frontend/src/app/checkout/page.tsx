'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Banknote, CheckCircle2, MapPin } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { StoreNavbar } from '@/components/StoreNavbar';
import { listAddresses, type Address } from '@/lib/auth';
import { formatPrice } from '@/lib/catalog';
import { checkoutOrder } from '@/lib/orders';
import { useCartStore } from '@/store/cart';

export default function CheckoutPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const { items, clearLocalCart } = useCartStore();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    listAddresses()
      .then((list) => {
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def) {
          setSelectedAddressId(def.id);
        }
      })
      .catch(() => {});
  }, [user]);

  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shippingFee = subtotal >= 100 || subtotal === 0 ? 0 : 5;
  const total = subtotal + shippingFee;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (items.length === 0) return;

    setError(null);
    setSubmitting(true);
    try {
      const order = await checkoutOrder({
        addressId: selectedAddressId !== 'new' ? selectedAddressId : undefined,
        shippingAddress:
          selectedAddressId === 'new'
            ? { fullName, phone, street, city, state, postalCode, country: 'Nepal' }
            : undefined,
        deliveryNotes: deliveryNotes.trim() || undefined,
        paymentMethod: 'COD',
      });
      clearLocalCart();
      router.replace(`/orders/${order.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <StoreNavbar />

      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Checkout</h1>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {items.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-zinc-200 bg-white p-10 text-center">
            <p className="text-base font-medium text-zinc-900">Your cart is empty</p>
            <Link
              href="/products"
              className="mt-4 inline-block rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white"
            >
              Browse catalog
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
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
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Recipient full name"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                    />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Phone number"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      required
                      value={street}
                      onChange={(e) => setStreet(e.target.value)}
                      placeholder="Street address"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900 sm:col-span-2"
                    />
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      required
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="State / Province"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                    />
                    <input
                      type="text"
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="Postal code"
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                    />
                  </div>
                )}

                <div className="mt-4">
                  <label className="block text-xs font-medium uppercase tracking-wide text-zinc-500">
                    Delivery Notes (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Landmark, preferred delivery time, or gate code..."
                    className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-zinc-900"
                  />
                </div>
              </section>

              <section className="rounded-2xl border-2 border-emerald-600 bg-emerald-50/40 p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <Banknote className="mt-0.5 h-6 w-6 text-emerald-700" />
                    <div>
                      <h2 className="text-base font-semibold text-zinc-900">
                        Cash on Delivery (COD)
                      </h2>
                      <p className="mt-1 text-sm text-zinc-600">
                        Pay in cash directly to the courier upon delivery. No online card or
                        prepayment required.
                      </p>
                    </div>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                </div>
              </section>
            </div>

            <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-6">
              <h2 className="text-lg font-semibold text-zinc-900">Order Summary</h2>
              <ul className="mt-4 divide-y divide-zinc-100 text-sm">
                {items.map((item) => (
                  <li key={item.variantId} className="flex justify-between py-2.5">
                    <span className="text-zinc-700">
                      {item.quantity} × {item.productName} ({item.variantName})
                    </span>
                    <span className="font-medium text-zinc-900">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-sm">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Shipping</span>
                  <span>{shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}</span>
                </div>
                <div className="flex justify-between border-t border-zinc-100 pt-2 text-base font-bold text-zinc-900">
                  <span>Total (COD)</span>
                  <span>{formatPrice(total)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-6 w-full rounded-xl bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                {submitting ? 'Placing COD Order...' : 'Place COD Order'}
              </button>
            </aside>
          </form>
        )}
      </main>
    </div>
  );
}
