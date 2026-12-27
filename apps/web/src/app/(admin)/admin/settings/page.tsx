'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, Save } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { ImageUploadField } from '@/components/ImageUploadField';
import { STORE_SETTINGS_QUERY_KEY } from '@/components/StoreSettingsProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  DEFAULT_STORE_SETTINGS,
  fetchStoreSettings,
  updateStoreSettings,
} from '@/lib/settings';

interface BrandingDraft {
  storeName: string;
  storeDescription: string;
  logoUrl: string;
}

export default function AdminBrandingSettingsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: STORE_SETTINGS_QUERY_KEY,
    queryFn: fetchStoreSettings,
  });

  const [draft, setDraft] = useState<BrandingDraft | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const current: BrandingDraft = draft ?? {
    storeName: settings?.storeName ?? DEFAULT_STORE_SETTINGS.storeName,
    storeDescription: settings?.storeDescription ?? DEFAULT_STORE_SETTINGS.storeDescription,
    logoUrl: settings?.logoUrl ?? '',
  };

  const updateField = <K extends keyof BrandingDraft>(key: K, value: BrandingDraft[K]) => {
    setDraft((prev) => ({
      ...(prev ?? current),
      [key]: value,
    }));
  };

  const saveMutation = useMutation({
    mutationFn: updateStoreSettings,
    onSuccess: (updated) => {
      queryClient.setQueryData(STORE_SETTINGS_QUERY_KEY, updated);
      setDraft(null);
      setErrorMessage(null);
      setSavedNotice('Branding saved. Store name, logo, and description are now live.');
      router.refresh();
    },
    onError: (err) => {
      setSavedNotice(null);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save branding settings');
    },
  });

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavedNotice(null);
    setErrorMessage(null);
    saveMutation.mutate({
      storeName: current.storeName.trim(),
      storeDescription: current.storeDescription.trim(),
      logoUrl: current.logoUrl.trim() || null,
    });
  }

  function handleResetDefaults() {
    setDraft({
      storeName: DEFAULT_STORE_SETTINGS.storeName,
      storeDescription: DEFAULT_STORE_SETTINGS.storeDescription,
      logoUrl: '',
    });
    setSavedNotice(null);
    setErrorMessage(null);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Store Branding Settings
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Customize your project name, logo, and description dynamically across the storefront,
          header, footer, emails, and metadata.
        </p>
      </div>

      {/* Live Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live Preview</CardTitle>
          <CardDescription>
            How your brand appears on light and dark surfaces.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-zinc-200 bg-white p-5">
            <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              Light Surface
            </p>
            <BrandLogo
              size="md"
              name={current.storeName.trim() || DEFAULT_STORE_SETTINGS.storeName}
              logoUrl={current.logoUrl.trim() || null}
            />
            <p className="mt-3 line-clamp-2 text-xs text-zinc-600">
              {current.storeDescription.trim() || DEFAULT_STORE_SETTINGS.storeDescription}
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-100">
            <p className="mb-3 font-mono text-[10px] uppercase tracking-widest text-zinc-500">
              Header / Footer Surface
            </p>
            <BrandLogo
              size="md"
              inverted
              name={current.storeName.trim() || DEFAULT_STORE_SETTINGS.storeName}
              logoUrl={current.logoUrl.trim() || null}
            />
            <p className="mt-3 line-clamp-2 text-xs text-zinc-400">
              {current.storeDescription.trim() || DEFAULT_STORE_SETTINGS.storeDescription}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Brand Details</CardTitle>
          <CardDescription>
            Changes are stored in the database and take effect immediately for all visitors.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-zinc-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading branding settings...
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {savedNotice && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{savedNotice}</span>
                </div>
              )}

              {errorMessage && (
                <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="store-name">Project / Store Name</Label>
                <Input
                  id="store-name"
                  type="text"
                  required
                  maxLength={80}
                  value={current.storeName}
                  onChange={(e) => updateField('storeName', e.target.value)}
                  placeholder="e.g. Mero Shop"
                />
                <p className="text-xs text-zinc-500">
                  Displayed in the header, footer watermark, browser tab, login page, and emails.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="store-description">Store Description</Label>
                <Textarea
                  id="store-description"
                  rows={3}
                  required
                  maxLength={320}
                  value={current.storeDescription}
                  onChange={(e) => updateField('storeDescription', e.target.value)}
                  placeholder="Short tagline describing your store"
                />
                <p className="text-xs text-zinc-500">
                  {current.storeDescription.length}/320 characters &middot; Used in the footer,
                  hero copy, and SEO meta description.
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
                <ImageUploadField
                  id="store-logo-upload"
                  label="Custom Logo Image (optional)"
                  value={current.logoUrl}
                  onChange={(url) => updateField('logoUrl', url)}
                  folder="general"
                />

                <div className="space-y-1.5">
                  <Label htmlFor="store-logo-url">Or paste a Logo URL</Label>
                  <div className="flex gap-2">
                    <Input
                      id="store-logo-url"
                      type="text"
                      value={current.logoUrl}
                      onChange={(e) => updateField('logoUrl', e.target.value)}
                      placeholder="https://... or /logo.svg (leave empty for default mark)"
                    />
                    {current.logoUrl && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => updateField('logoUrl', '')}
                      >
                        Use Default
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-1.5 h-4 w-4" />
                      Save Branding
                    </>
                  )}
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetDefaults}
                  disabled={saveMutation.isPending}
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Reset Fields to Default
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
