'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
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
    } catch {
      clearToken();
      setUser(null);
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
        setUser(profile);
        void useCartStore.getState().syncWithServer();
      })
      .catch(() => {
        clearToken();
        setUser(null);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginRequest(email, password);
    setUser(res.user);
    await useCartStore.getState().syncWithServer();
    return res.user;
  }, []);

  const register = useCallback(async (email: string, password: string, name?: string) => {
    const res = await registerCustomerRequest(email, password, name);
    setUser(res.user);
    await useCartStore.getState().syncWithServer();
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    await logoutRequest();
    useCartStore.getState().clearLocalCart();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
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
