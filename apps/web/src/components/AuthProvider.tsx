'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, saveToken } from '@/lib/api';
import {
  clearToken,
  fetchMe,
  getStoredToken,
  loginRequest,
  logoutRequest,
  registerCustomerRequest,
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
    const accessToken = getStoredToken();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return;
    }

    try {
      const profile = await fetchMe();
      setUser(profile);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearToken();
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const accessToken = getStoredToken();
    if (!accessToken) {
      queueMicrotask(() => {
        setUser(null);
        setLoading(false);
      });
      return;
    }

    fetchMe()
      .then((profile) => {
        saveToken(accessToken);
        setUser(profile);
        void useCartStore.getState().syncWithServer({ merge: false });
      })
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) {
          clearToken();
          setUser(null);
        }
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginRequest(email, password);
    setUser(res.user);
    await useCartStore.getState().syncWithServer({ merge: true });
    return res.user;
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    const res = await registerCustomerRequest(email, password, name);
    setUser(res.user);
    await useCartStore.getState().syncWithServer({ merge: true });
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearToken();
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
