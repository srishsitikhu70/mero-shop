'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ApiError } from '@/lib/api';
import {
  clearFrontendSessionCookie,
  fetchMe,
  loginRequest,
  logoutRequest,
  registerCustomerRequest,
  syncFrontendSessionCookie,
  type AuthUser,
} from '@/lib/auth';
import { useCartStore } from '@/store/cart';

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (email: string, password: string, name?: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const profile = await fetchMe();
      setUser(profile);
      useCartStore.getState().setAuthenticated(true);
      void syncFrontendSessionCookie(profile.role);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
        useCartStore.getState().setAuthenticated(false);
        void clearFrontendSessionCookie();
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe()
      .then((profile) => {
        setUser(profile);
        useCartStore.getState().setAuthenticated(true);
        void syncFrontendSessionCookie(profile.role);
        void useCartStore.getState().syncWithServer({ merge: false });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          useCartStore.getState().setAuthenticated(false);
          void clearFrontendSessionCookie();
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginRequest(email, password);
    setUser(res.user);
    useCartStore.getState().setAuthenticated(true);
    await useCartStore.getState().syncWithServer({ merge: true });
    return res.user;
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    const res = await registerCustomerRequest(email, password, name);
    setUser(res.user);
    useCartStore.getState().setAuthenticated(true);
    await useCartStore.getState().syncWithServer({ merge: true });
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      useCartStore.getState().setAuthenticated(false);
      useCartStore.getState().clearLocalCart();
      setUser(null);
    }
  }, []);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user) return false;
      if (user.permissions) {
        return user.permissions.includes(permission);
      }
      return user.role === 'ADMIN';
    },
    [user],
  );

  const hasAnyPermission = useCallback(
    (permissions: string[]) => permissions.some((p) => hasPermission(p)),
    [hasPermission],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        refreshUser,
        hasPermission,
        hasAnyPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
