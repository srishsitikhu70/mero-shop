'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/components/AuthProvider';
import { RoleGuard } from '@/components/RoleGuard';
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
  createAddress,
  deleteAddress,
  fetchUserProfile,
  setDefaultAddress,
  updateProfile,
  type UserProfile,
} from '@/lib/auth';
import {
  addressSchema,
  profileSchema,
  type AddressFormValues,
  type ProfileFormValues,
} from '@/schemas/account.schema';

function AccountContent() {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();

  const [message, setMessage] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [editProfileOpen, setEditProfileOpen] = useState(false);

  const profileQuery = useQuery({
    queryKey: ['user', 'profile'],
    queryFn: fetchUserProfile,
  });

  const addresses = profileQuery.data?.addresses ?? [];
  const loading = profileQuery.isLoading;
  const error =
    mutationError ??
    (profileQuery.error instanceof Error
      ? profileQuery.error.message
      : profileQuery.error
        ? 'Failed to load profile'
        : null);
  const setError = setMutationError;

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '', phone: '' },
    values: profileQuery.data
      ? {
          name: profileQuery.data.name ?? '',
          phone: profileQuery.data.phone ?? '',
        }
      : undefined,
  });

  const addressForm = useForm<AddressFormValues>({
    resolver: zodResolver(addressSchema),
    defaultValues: {
      label: 'Home',
      fullName: '',
      phone: '',
      street: '',
      city: '',
      state: '',
      postalCode: '',
      isDefault: false,
    },
  });

  async function handleSaveProfile(values: ProfileFormValues) {
    setError(null);
    setMessage(null);
    try {
      const updated = await updateProfile({ name: values.name, phone: values.phone });
      queryClient.setQueryData<UserProfile>(['user', 'profile'], updated);
      await refreshUser();
      setEditProfileOpen(false);
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    }
  }

  async function handleAddAddress(values: AddressFormValues) {
    setError(null);
    setMessage(null);
    try {
      await createAddress(values);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['user', 'profile'] }),
        queryClient.invalidateQueries({ queryKey: ['addresses'] }),
      ]);
      addressForm.reset();
      setMessage('Address added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add address');
    }
  }

  async function handleSetDefault(addressId: number) {
    setError(null);
    try {
      await setDefaultAddress(addressId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['user', 'profile'] }),
        queryClient.invalidateQueries({ queryKey: ['addresses'] }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set default address');
    }
  }

  async function handleDeleteAddress(addressId: number) {
    setError(null);
    try {
      await deleteAddress(addressId);
      queryClient.setQueryData<UserProfile>(['user', 'profile'], (prev) =>
        prev ? { ...prev, addresses: prev.addresses.filter((a) => a.id !== addressId) } : prev,
      );
      await queryClient.invalidateQueries({ queryKey: ['addresses'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete address');
    }
  }

  return (
    <div className="bg-zinc-50">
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
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Profile</h1>
              <p className="mt-1 text-sm text-zinc-600">
                Signed in as{' '}
                <span className="font-medium text-zinc-900">
                  {user?.role === 'CUSTOMER'
                    ? profileQuery.data?.name || user?.name || user?.email
                    : user?.email}
                </span>{' '}
                ({user?.role})
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setError(null);
                setMessage(null);
                profileForm.reset({
                  name: profileQuery.data?.name ?? user?.name ?? '',
                  phone: profileQuery.data?.phone ?? user?.phone ?? '',
                });
                setEditProfileOpen(true);
              }}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit Profile
            </Button>
          </div>

          <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-zinc-100 pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
                Full name
              </dt>
              <dd className="mt-1 text-sm font-medium text-zinc-900">
                {profileQuery.data?.name || user?.name || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">Phone</dt>
              <dd className="mt-1 text-sm font-medium text-zinc-900">
                {profileQuery.data?.phone || user?.phone || '—'}
              </dd>
            </div>
          </dl>
        </section>

        <Dialog open={editProfileOpen} onOpenChange={setEditProfileOpen}>
          <DialogContent onClose={() => setEditProfileOpen(false)}>
            <DialogHeader>
              <DialogTitle>Edit Profile</DialogTitle>
              <DialogDescription>
                Update your display name and phone number for{' '}
                {user?.role === 'CUSTOMER'
                  ? profileQuery.data?.name || user?.name || user?.email
                  : user?.email}
                .
              </DialogDescription>
            </DialogHeader>

            <form
              noValidate
              onSubmit={profileForm.handleSubmit(handleSaveProfile)}
              className="mt-4 space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Full name</Label>
                <Input
                  id="profile-name"
                  type="text"
                  placeholder="Your name"
                  {...profileForm.register('name')}
                />
                {profileForm.formState.errors.name && (
                  <p className="text-xs text-red-600">
                    {profileForm.formState.errors.name.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-phone">Phone</Label>
                <Input
                  id="profile-phone"
                  type="tel"
                  placeholder="+977 98..."
                  {...profileForm.register('phone')}
                />
                {profileForm.formState.errors.phone && (
                  <p className="text-xs text-red-600">
                    {profileForm.formState.errors.phone.message}
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditProfileOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={profileForm.formState.isSubmitting}>
                  {profileForm.formState.isSubmitting ? 'Saving...' : 'Save profile'}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-zinc-700" />
            <h2 className="text-lg font-semibold text-zinc-900">Saved Shipping Addresses</h2>
          </div>

          {loading ? (
            <CardGridSkeleton count={2} className="mt-4" />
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
            noValidate
            onSubmit={addressForm.handleSubmit(handleAddAddress)}
            className="mt-6 grid grid-cols-1 gap-3 border-t border-zinc-100 pt-6 sm:grid-cols-3"
          >
            <div>
              <Input
                type="text"
                placeholder="Label (e.g. Home, Office)"
                {...addressForm.register('label')}
              />
              {addressForm.formState.errors.label && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.label.message}
                </p>
              )}
            </div>
            <div>
              <Input
                type="text"
                placeholder="Recipient full name"
                {...addressForm.register('fullName')}
              />
              {addressForm.formState.errors.fullName && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.fullName.message}
                </p>
              )}
            </div>
            <div>
              <Input
                type="tel"
                placeholder="Delivery phone"
                {...addressForm.register('phone')}
              />
              {addressForm.formState.errors.phone && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.phone.message}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Input
                type="text"
                placeholder="Street address"
                {...addressForm.register('street')}
              />
              {addressForm.formState.errors.street && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.street.message}
                </p>
              )}
            </div>
            <div>
              <Input
                type="text"
                placeholder="City"
                {...addressForm.register('city')}
              />
              {addressForm.formState.errors.city && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.city.message}
                </p>
              )}
            </div>
            <div>
              <Input
                type="text"
                placeholder="State / Province"
                {...addressForm.register('state')}
              />
              {addressForm.formState.errors.state && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.state.message}
                </p>
              )}
            </div>
            <div>
              <Input
                type="text"
                placeholder="Postal code"
                {...addressForm.register('postalCode')}
              />
              {addressForm.formState.errors.postalCode && (
                <p className="mt-1 text-xs text-red-600">
                  {addressForm.formState.errors.postalCode.message}
                </p>
              )}
            </div>
            <Label htmlFor="address-default" className="flex items-center gap-2 font-normal">
              <Checkbox
                id="address-default"
                {...addressForm.register('isDefault')}
              />
              Set as default
            </Label>
            <div className="sm:col-span-3">
              <Button
                type="submit"
                disabled={addressForm.formState.isSubmitting}
              >
                <Plus className="h-4 w-4" />
                {addressForm.formState.isSubmitting ? 'Adding address...' : 'Add shipping address'}
              </Button>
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
