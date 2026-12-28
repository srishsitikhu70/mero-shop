'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Lock, LogIn, Mail } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { BrandLogo } from '@/components/BrandLogo';
import { useStoreSettingsQuery } from '@/components/StoreSettingsProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { AuthCardSkeleton } from '@/components/ui/skeleton';
import { getRoleHomePath } from '@/lib/auth';
import { loginSchema, type LoginFormValues } from '@/schemas/auth.schema';

export default function LoginPage() {
  const { login, loading: authLoading } = useAuth();
  const { settings, isLoading: settingsLoading } = useStoreSettingsQuery();
  const storeName = settings.storeName;
  const router = useRouter();
  const loading = authLoading || settingsLoading;

  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { isSubmitting, errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setError(null);

    try {
      const user = await login(values.email, values.password);
      router.replace(getRoleHomePath(user.role));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 dark:bg-zinc-950">
      {loading ? (
        <AuthCardSkeleton fields={2} />
      ) : (
        <Card className="w-full max-w-md">
        <CardHeader>
          <div className="mb-2">
            <BrandLogo size="md" />
          </div>
          <CardTitle className="text-2xl">Sign in to {storeName}</CardTitle>
          <CardDescription>
            Customers, staff, and administrators sign in here.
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
                Password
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

            <Button type="submit" disabled={isSubmitting} className="w-full">
              <LogIn className="h-4 w-4" />
              {isSubmitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-between text-sm text-zinc-600">
            <span>New customer?</span>
            <Link href="/register" className="font-medium text-zinc-900 hover:underline">
              Create an account
            </Link>
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
