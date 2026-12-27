import { Suspense, type ReactNode } from 'react';
import { CustomerFooter } from '@/components/CustomerFooter';
import { CustomerHeader } from '@/components/CustomerHeader';

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <Suspense
        fallback={
          <header className="sticky top-0 z-30 h-16 border-b border-zinc-200 bg-white/95 dark:border-zinc-800 dark:bg-zinc-950/95" />
        }
      >
        <CustomerHeader />
      </Suspense>
      <div className="flex-1">{children}</div>
      <CustomerFooter />
    </div>
  );
}
