'use client';

import { usePathname } from 'next/navigation';
import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'light' | 'dark' | 'system';
export type ThemeScope = 'storefront' | 'admin';

const STORAGE_KEYS: Record<ThemeScope, string> = {
  storefront: 'mero_shop_theme_storefront',
  admin: 'mero_shop_theme_admin',
};

function readStoredTheme(scope: ThemeScope): ThemeMode {
  if (typeof window === 'undefined') return 'system';
  const raw = window.localStorage.getItem(STORAGE_KEYS[scope]);
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

function getSystemDark(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

interface ThemeContextValue {
  scope: ThemeScope;
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  storefrontTheme: ThemeMode;
  adminTheme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  setScopeTheme: (scope: ThemeScope, mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function ScopeSync({ onScopeChange }: { onScopeChange: (scope: ThemeScope) => void }) {
  const pathname = usePathname();
  useEffect(() => {
    onScopeChange(pathname?.startsWith('/admin') ? 'admin' : 'storefront');
  }, [pathname, onScopeChange]);
  return null;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState<ThemeScope>(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
      ? 'admin'
      : 'storefront',
  );

  const [storefrontTheme, setStorefrontTheme] = useState<ThemeMode>(() =>
    readStoredTheme('storefront'),
  );
  const [adminTheme, setAdminTheme] = useState<ThemeMode>(() =>
    readStoredTheme('admin'),
  );
  const [systemDark, setSystemDark] = useState<boolean>(() => getSystemDark());

  const theme = scope === 'admin' ? adminTheme : storefrontTheme;
  const resolvedTheme: 'light' | 'dark' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    root.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  const setScopeTheme = useCallback((targetScope: ThemeScope, mode: ThemeMode) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEYS[targetScope], mode);
    }
    if (targetScope === 'admin') {
      setAdminTheme(mode);
    } else {
      setStorefrontTheme(mode);
    }
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setScopeTheme(scope, mode);
    },
    [scope, setScopeTheme],
  );

  return (
    <ThemeContext.Provider
      value={{
        scope,
        theme,
        resolvedTheme,
        storefrontTheme,
        adminTheme,
        setTheme,
        setScopeTheme,
      }}
    >
      <Suspense fallback={null}>
        <ScopeSync onScopeChange={setScope} />
      </Suspense>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
