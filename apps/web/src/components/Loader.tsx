import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface LoaderProps {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

export function Loader({ label = 'Loading...', fullScreen = false, className }: LoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-center gap-2.5 text-sm text-zinc-500 dark:text-zinc-400',
        fullScreen ? 'min-h-screen bg-zinc-50 dark:bg-zinc-950' : 'py-10',
        className,
      )}
    >
      <Loader2 className="h-5 w-5 animate-spin text-zinc-600 dark:text-zinc-300" />
      {label && <span>{label}</span>}
    </div>
  );
}
