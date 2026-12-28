'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Lock, Mail, User, UserPlus } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { useStoreSettingsQuery } from '@/components/StoreSettingsProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { AuthCardSkeleton } from '@/components/ui/skeleton';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth.schema';

export default function RegisterPage() {
  const { register: registerUser, loading: authLoading } = useAuth();
  const { isLoading: settingsLoading } = useStoreSettingsQuery();
  const router = useRouter();
  const loading = authLoading || settingsLoading;

  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values: RegisterFormValues) {
    setError(null);

    try {
      await registerUser(values.email, values.password, values.name);
      router.replace('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      {loading ? (
        <AuthCardSkeleton fields={4} />
      ) : (
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-2">
              <BrandLogo size="md" />
            </div>
            <CardTitle className="text-2xl">Create customer account</CardTitle>
          <CardDescription>
            Sign up to shop and manage your Cash on Delivery orders.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="name" className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-zinc-500" />
                Full name
              </Label>
              <Input
                id="name"
                type="text"
                placeholder="Enter your full name"
                {...register('name')}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email" className="inline-flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-zinc-500" />
                Email
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                {...register('email')}
              />
              {errors.email && (
                <p className="text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-zinc-500" />
                Password (min. 8 characters)
              </Label>
              <PasswordInput
                id="password"
                placeholder="Enter your password"
                {...register('password')}
              />
              {errors.password && (
                <p className="text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword" className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-zinc-500" />
                Confirm password
              </Label>
              <PasswordInput
                id="confirmPassword"
                placeholder="Confirm your password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-red-600">{errors.confirmPassword.message}</p>
              )}
            </div>

            <Button type="submit" disabled={isSubmitting} className="w-full">
              <UserPlus className="h-4 w-4" />
              {isSubmitting ? 'Creating account...' : 'Create account'}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-between text-sm text-zinc-600">
            <span>Already have an account?</span>
            <Link href="/login" className="font-medium text-zinc-900 hover:underline">
              Sign in
            </Link>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
