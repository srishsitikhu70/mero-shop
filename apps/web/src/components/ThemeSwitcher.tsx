'use client';

import { useSyncExternalStore } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode, type ThemeScope } from '@/components/ThemeProvider';
import { cn } from '@/lib/utils';

const OPTIONS: Array<{
  mode: ThemeMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { mode: 'light', label: 'Light', icon: Sun },
  { mode: 'dark', label: 'Dark', icon: Moon },
  { mode: 'system', label: 'System', icon: Monitor },
];

const emptySubscribe = () => () => {};

export function ThemeSwitcher({
  scope,
  variant = 'default',
}: {
  scope?: ThemeScope;
  variant?: 'default' | 'dark';
}) {
  const { theme, storefrontTheme, adminTheme, setTheme, setScopeTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const activeMode =
    scope === 'admin'
      ? adminTheme
      : scope === 'storefront'
        ? storefrontTheme
        : theme;

  const handleSelect = (mode: ThemeMode) => {
    if (scope) {
      setScopeTheme(scope, mode);
    } else {
      setTheme(mode);
    }
  };

  const isDarkSurface = variant === 'dark';

  return (
    <div
      role="group"
      aria-label={`${scope ?? 'Active'} theme`}
      className={cn(
        'inline-flex items-center rounded-lg border p-0.5',
        isDarkSurface
          ? 'w-full justify-between border-zinc-800 bg-zinc-900'
          : 'border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800',
      )}
    >
      {OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const selected = mounted && activeMode === opt.mode;
        return (
          <button
            key={opt.mode}
            type="button"
            onClick={() => handleSelect(opt.mode)}
            title={`${opt.label} theme`}
            aria-label={`${opt.label} theme`}
            aria-pressed={selected}
            className={cn(
              'inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium transition-colors',
              isDarkSurface
                ? cn(
                    'flex-1',
                    selected
                      ? 'bg-zinc-700 text-white'
                      : 'text-zinc-400 hover:text-zinc-100',
                  )
                : selected
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            <span className={isDarkSurface ? 'inline' : 'hidden md:inline'}>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
