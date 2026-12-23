import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api } from '@/lib/api';

export interface CartItemEntry {
  variantId: number;
  productId: number;
  productName: string;
  productSlug: string;
  variantName: string;
  sku: string;
  price: number;
  stock: number;
  image: string | null;
  quantity: number;
}

interface ServerCartResponse {
  id: number | null;
  items: Array<{
    variantId: number;
    productId: number;
    productName: string;
    productSlug: string;
    variantName: string;
    sku: string;
    price: string;
    stock: number;
    image: string | null;
    quantity: number;
  }>;
  subtotal: string;
  itemCount: number;
}

interface CartState {
  items: CartItemEntry[];
  error: string | null;
  isAuthenticated: boolean;
  setAuthenticated: (authenticated: boolean) => void;
  clearError: () => void;
  addItem: (item: CartItemEntry) => Promise<boolean>;
  updateQuantity: (variantId: number, quantity: number) => Promise<void>;
  removeItem: (variantId: number) => Promise<void>;
  syncWithServer: (options?: { merge?: boolean }) => Promise<void>;
  clearLocalCart: () => void;
}

function mapServerItems(res: ServerCartResponse): CartItemEntry[] {
  return res.items.map((i) => ({
    variantId: i.variantId,
    productId: i.productId,
    productName: i.productName,
    productSlug: i.productSlug,
    variantName: i.variantName,
    sku: i.sku,
    price: Number(i.price),
    stock: i.stock,
    image: i.image,
    quantity: i.quantity,
  }));
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      error: null,
      isAuthenticated: false,

      setAuthenticated: (authenticated) => set({ isAuthenticated: authenticated }),

      clearError: () => set({ error: null }),

      addItem: async (incoming) => {
        set({ error: null });
        if (get().isAuthenticated) {
          try {
            const { data } = await api.post<ServerCartResponse>('/cart/items', {
              variantId: incoming.variantId,
              quantity: incoming.quantity,
            });
            set({ items: mapServerItems(data) });
            return true;
          } catch (err) {
            set({ error: err instanceof Error ? err.message : 'Unable to add item' });
            return false;
          }
        }

        const current = get().items;
        const existing = current.find((i) => i.variantId === incoming.variantId);
        const nextQuantity = (existing?.quantity ?? 0) + incoming.quantity;

        if (nextQuantity > incoming.stock) {
          set({
            error: `Only ${incoming.stock} unit(s) available for ${incoming.productName}`,
          });
          return false;
        }

        if (existing) {
          set({
            items: current.map((i) =>
              i.variantId === incoming.variantId ? { ...i, quantity: nextQuantity } : i,
            ),
          });
        } else {
          set({ items: [...current, incoming] });
        }
        return true;
      },

      updateQuantity: async (variantId, quantity) => {
        set({ error: null });
        if (get().isAuthenticated) {
          try {
            const { data } = await api.patch<ServerCartResponse>(`/cart/items/${variantId}`, {
              quantity,
            });
            set({ items: mapServerItems(data) });
          } catch (err) {
            set({ error: err instanceof Error ? err.message : 'Unable to update quantity' });
          }
          return;
        }

        const current = get().items;
        if (quantity <= 0) {
          set({ items: current.filter((i) => i.variantId !== variantId) });
          return;
        }

        const target = current.find((i) => i.variantId === variantId);
        if (!target) return;

        if (quantity > target.stock) {
          set({ error: `Only ${target.stock} unit(s) available` });
          return;
        }

        set({
          items: current.map((i) =>
            i.variantId === variantId ? { ...i, quantity } : i,
          ),
        });
      },

      removeItem: async (variantId) => {
        set({ error: null });
        if (get().isAuthenticated) {
          try {
            const { data } = await api.delete<ServerCartResponse>(`/cart/items/${variantId}`);
            set({ items: mapServerItems(data) });
          } catch (err) {
            set({ error: err instanceof Error ? err.message : 'Unable to remove item' });
          }
          return;
        }

        set({ items: get().items.filter((i) => i.variantId !== variantId) });
      },

      syncWithServer: async (options) => {
        if (!get().isAuthenticated) return;

        const shouldMerge = options?.merge === true;

        try {
          if (shouldMerge) {
            const guestItems = get().items.map((i) => ({
              variantId: i.variantId,
              quantity: i.quantity,
            }));
            const { data } = await api.post<ServerCartResponse>('/cart/merge', {
              items: guestItems,
            });
            set({ items: mapServerItems(data), error: null });
          } else {
            const { data } = await api.get<ServerCartResponse>('/cart');
            set({ items: mapServerItems(data), error: null });
          }
        } catch {
          // Keep local state if sync fails
        }
      },

      clearLocalCart: () => set({ items: [], error: null }),
    }),
    {
      name: 'xcommerce-cart',
      partialize: (state) => ({ items: state.items }),
    },
  ),
);
