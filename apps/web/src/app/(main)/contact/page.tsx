'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { fetchProducts } from '@/lib/catalog';
import { contactSchema, type ContactFormValues } from '@/schemas/contact.schema';

interface ContactResponse {
  success: boolean;
  message: string;
}

export default function ContactPage() {
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const productsQuery = useQuery({
    queryKey: ['products', { limit: 50 }],
    queryFn: () => fetchProducts({ limit: 50 }),
  });

  const products = productsQuery.data?.items ?? [];

  const form = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: '',
      email: '',
      productSlug: '',
      subject: '',
      message: '',
    },
  });

  const sendMutation = useMutation({
    mutationFn: async (values: ContactFormValues) => {
      const { data } = await api.post<ContactResponse>('/contact', values);
      return data;
    },
    onSuccess: (data) => {
      setErrorMessage(null);
      setSentMessage(data.message || 'Your inquiry has been sent. We will get back to you soon.');
      form.reset();
    },
    onError: (err) => {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not send your message right now.',
      );
    },
  });

  function onSubmit(values: ContactFormValues) {
    setErrorMessage(null);
    sendMutation.mutate(values);
  }

  return (
    <div className="bg-zinc-50">
      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900">
            Contact Us About Products
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Have questions about product specs, sizing, stock availability, or Cash on Delivery?
            Send us an inquiry and our team will get back to you.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-zinc-700" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Email Support
                  </p>
                  <p className="text-sm font-medium text-zinc-900">rambaka46@gmail.com</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-zinc-700" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Phone / WhatsApp
                  </p>
                  <p className="text-sm font-medium text-zinc-900">+977 980-0000000</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <MapPin className="h-5 w-5 text-zinc-700" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Store Location
                  </p>
                  <p className="text-sm font-medium text-zinc-900">Kathmandu, Nepal</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 lg:col-span-2">
            {sentMessage ? (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h2 className="text-xl font-semibold text-zinc-900">Inquiry Sent</h2>
                <p className="mx-auto max-w-md text-sm text-zinc-600">{sentMessage}</p>
                <div className="pt-2">
                  <Button type="button" variant="outline" onClick={() => setSentMessage(null)}>
                    Send Another Message
                  </Button>
                </div>
              </div>
            ) : (
              <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
                  <MessageSquare className="h-5 w-5 text-zinc-700" />
                  <h2 className="text-base font-semibold text-zinc-900">Product Inquiry Form</h2>
                </div>

                {errorMessage && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your Name</Label>
                    <Input
                      id="contact-name"
                      type="text"
                      placeholder="Enter your full name"
                      {...form.register('name')}
                    />
                    {form.formState.errors.name && (
                      <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email Address</Label>
                    <Input
                      id="contact-email"
                      type="email"
                      placeholder="Enter your email"
                      {...form.register('email')}
                    />
                    {form.formState.errors.email && (
                      <p className="text-xs text-red-600">{form.formState.errors.email.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-product">Product (optional)</Label>
                    <Select
                      id="contact-product"
                      className="w-full"
                      {...form.register('productSlug')}
                    >
                      <option value="">General product question</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.slug}>
                          {p.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-subject">Subject</Label>
                    <Input
                      id="contact-subject"
                      type="text"
                      placeholder="Enter your subject"
                      {...form.register('subject')}
                    />
                    {form.formState.errors.subject && (
                      <p className="text-xs text-red-600">{form.formState.errors.subject.message}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    rows={4}
                    placeholder="Enter your message"
                    {...form.register('message')}
                  />
                  {form.formState.errors.message && (
                    <p className="text-xs text-red-600">{form.formState.errors.message.message}</p>
                  )}
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={sendMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    'Send Inquiry'
                  )}
                </Button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
