import type { ReactNode } from 'react';
import { CustomerFooter } from '@/components/CustomerFooter';
import { CustomerHeader } from '@/components/CustomerHeader';

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50">
      <CustomerHeader />
      <div className="flex-1">{children}</div>
      <CustomerFooter />
    </div>
  );
}
