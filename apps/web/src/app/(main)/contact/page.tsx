'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { CheckCircle2, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { fetchProducts } from '@/lib/catalog';
import { contactSchema, type ContactFormValues } from '@/schemas/contact.schema';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState<ContactFormValues | null>(null);

  const mailtoHref = submitted
    ? `mailto:support@meroshop.com?subject=${encodeURIComponent(
        submitted.subject,
      )}&body=${encodeURIComponent(
        `Name: ${submitted.name}\nEmail: ${submitted.email}${
          submitted.productSlug ? `\nProduct: ${submitted.productSlug}` : ''
        }\n\n${submitted.message}`,
      )}`
    : '';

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

  function onSubmit(values: ContactFormValues) {
    setSubmitted(values);
    form.reset();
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
                  <p className="text-sm font-medium text-zinc-900">support@meroshop.com</p>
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
            {submitted ? (
              <div className="space-y-4 py-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <h2 className="text-xl font-semibold text-zinc-900">Inquiry Draft Ready</h2>
                <p className="mx-auto max-w-md text-sm text-zinc-600">
                  Direct email delivery is not configured on the server yet. Click below to open
                  your message in your email app and send it to{' '}
                  <span className="font-medium text-zinc-900">support@meroshop.com</span>.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <a
                    href={mailtoHref}
                    className="inline-flex items-center rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
                  >
                    Open Email Draft
                  </a>
                  <Button type="button" variant="outline" onClick={() => setSubmitted(null)}>
                    Edit / New Message
                  </Button>
                </div>
              </div>
            ) : (
              <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
                  <MessageSquare className="h-5 w-5 text-zinc-700" />
                  <h2 className="text-base font-semibold text-zinc-900">Product Inquiry Form</h2>
                </div>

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

                <Button type="submit" size="lg" className="w-full sm:w-auto">
                  Send Inquiry
                </Button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
