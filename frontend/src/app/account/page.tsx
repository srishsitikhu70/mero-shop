'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { PortalHeader } from '@/components/PortalHeader';
import { RoleGuard } from '@/components/RoleGuard';
import {
  createAddress,
  deleteAddress,
  fetchUserProfile,
  setDefaultAddress,
  updateProfile,
  type Address,
} from '@/lib/auth';

function AccountContent() {
  const { user, refreshUser } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [addingAddress, setAddingAddress] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [label, setLabel] = useState('Home');
  const [fullName, setFullName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  useEffect(() => {
    fetchUserProfile()
      .then((profile) => {
        setName(profile.name ?? '');
        setPhone(profile.phone ?? '');
        setAddresses(profile.addresses);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSavingProfile(true);
    try {
      const updated = await updateProfile({ name, phone });
      setAddresses(updated.addresses);
      await refreshUser();
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleAddAddress(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setAddingAddress(true);
    try {
      await createAddress({
        label,
        fullName,
        phone: addrPhone,
        street,
        city,
        state,
        postalCode,
        isDefault,
      });
      const profile = await fetchUserProfile();
      setAddresses(profile.addresses);
      setFullName('');
      setAddrPhone('');
      setStreet('');
      setCity('');
      setState('');
      setPostalCode('');
      setIsDefault(false);
      setMessage('Address added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add address');
    } finally {
      setAddingAddress(false);
    }
  }

  async function handleSetDefault(addressId: number) {
    setError(null);
    try {
      await setDefaultAddress(addressId);
      const profile = await fetchUserProfile();
      setAddresses(profile.addresses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set default address');
    }
  }

  async function handleDeleteAddress(addressId: number) {
    setError(null);
    try {
      await deleteAddress(addressId);
      setAddresses((prev) => prev.filter((a) => a.id !== addressId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete address');
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <PortalHeader title="Account Dashboard" />
      <main className="mx-auto max-w-5xl space-y-6 px-6 py-8">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {message}
          </div>
        )}

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-semibold text-zinc-900">Profile</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Signed in as <span className="font-medium text-zinc-900">{user?.email}</span> (
            {user?.role})
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-zinc-500">
                Full name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium uppercase tracking-wide text-zinc-500">
                Phone
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+977 98..."
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="w-full rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60 sm:w-auto"
              >
                {savingProfile ? 'Saving...' : 'Save profile'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-zinc-700" />
            <h2 className="text-lg font-semibold text-zinc-900">Saved Shipping Addresses</h2>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-zinc-500">Loading addresses...</p>
          ) : addresses.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">
              No saved addresses yet. Add one below for faster COD checkout.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="flex flex-col justify-between rounded-xl border border-zinc-200 p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-zinc-900">{addr.label}</span>
                      {addr.isDefault && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-zinc-800">{addr.fullName}</p>
                    <p className="text-sm text-zinc-600">{addr.phone}</p>
                    <p className="mt-1 text-sm text-zinc-600">
                      {addr.street}, {addr.city}, {addr.state} {addr.postalCode}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center gap-3 border-t border-zinc-100 pt-3">
                    {!addr.isDefault && (
                      <button
                        type="button"
                        onClick={() => void handleSetDefault(addr.id)}
                        className="text-xs font-medium text-zinc-700 hover:text-zinc-900 hover:underline"
                      >
                        Set as default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(addr.id)}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddAddress}
            className="mt-6 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-6 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Label (e.g. Home, Office)"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Recipient full name"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="tel"
              required
              value={addrPhone}
              onChange={(e) => setAddrPhone(e.target.value)}
              placeholder="Delivery phone"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder="Street address"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900 sm:col-span-2"
            />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              value={state}
              onChange={(e) => setState(e.target.value)}
              placeholder="State / Province"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <input
              type="text"
              required
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="Postal code"
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-900"
            />
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300"
              />
              Set as default
            </label>
            <div className="sm:col-span-3">
              <button
                type="submit"
                disabled={addingAddress}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" />
                {addingAddress ? 'Adding address...' : 'Add shipping address'}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

export default function AccountPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER', 'STAFF', 'ADMIN']}>
      <AccountContent />
    </RoleGuard>
  );
}
