import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { apiFetch, getStoredToken } from '@/lib/auth';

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
  drawerOpen: boolean;
  error: string | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  clearError: () => void;
  addItem: (item: CartItemEntry) => Promise<void>;
  updateQuantity: (variantId: number, quantity: number) => Promise<void>;
  removeItem: (variantId: number) => Promise<void>;
  syncWithServer: () => Promise<void>;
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
      drawerOpen: false,
      error: null,

      openDrawer: () => set({ drawerOpen: true }),
      closeDrawer: () => set({ drawerOpen: false }),
      clearError: () => set({ error: null }),

      addItem: async (incoming) => {
        set({ error: null });
        const token = getStoredToken();
        if (token) {
          try {
            const res = await apiFetch<ServerCartResponse>('/cart/items', {
              method: 'POST',
              body: JSON.stringify({
                variantId: incoming.variantId,
                quantity: incoming.quantity,
              }),
            });
            set({ items: mapServerItems(res), drawerOpen: true });
          } catch (err) {
            set({ error: err instanceof Error ? err.message : 'Unable to add item' });
          }
          return;
        }

        const current = get().items;
        const existing = current.find((i) => i.variantId === incoming.variantId);
        const nextQuantity = (existing?.quantity ?? 0) + incoming.quantity;

        if (nextQuantity > incoming.stock) {
          set({
            error: `Only ${incoming.stock} unit(s) available for ${incoming.productName}`,
          });
          return;
        }

        if (existing) {
          set({
            items: current.map((i) =>
              i.variantId === incoming.variantId ? { ...i, quantity: nextQuantity } : i,
            ),
            drawerOpen: true,
          });
        } else {
          set({ items: [...current, incoming], drawerOpen: true });
        }
      },

      updateQuantity: async (variantId, quantity) => {
        set({ error: null });
        const token = getStoredToken();
        if (token) {
          try {
            const res = await apiFetch<ServerCartResponse>(`/cart/items/${variantId}`, {
              method: 'PATCH',
              body: JSON.stringify({ quantity }),
            });
            set({ items: mapServerItems(res) });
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
        const token = getStoredToken();
        if (token) {
          try {
            const res = await apiFetch<ServerCartResponse>(`/cart/items/${variantId}`, {
              method: 'DELETE',
            });
            set({ items: mapServerItems(res) });
          } catch (err) {
            set({ error: err instanceof Error ? err.message : 'Unable to remove item' });
          }
          return;
        }

        set({ items: get().items.filter((i) => i.variantId !== variantId) });
      },

      syncWithServer: async () => {
        const token = getStoredToken();
        if (!token) return;

        const guestItems = get().items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
        }));

        try {
          const res = await apiFetch<ServerCartResponse>('/cart/merge', {
            method: 'POST',
            body: JSON.stringify({ items: guestItems }),
          });
          set({ items: mapServerItems(res), error: null });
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
