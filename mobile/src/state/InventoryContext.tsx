import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as db from '../db';
import { seedIfNeeded } from '../db/seed';
import type { Item, ItemDraft } from '../types';

interface InventoryValue {
  items: Item[];
  categories: string[];
  locations: string[];
  loading: boolean;
  reload: () => Promise<void>;
  addItem: (draft: ItemDraft) => Promise<number>;
  editItem: (id: number, draft: ItemDraft) => Promise<void>;
  removeItem: (id: number) => Promise<void>;
  adjust: (id: number, delta: number) => Promise<void>;
  addCategory: (name: string) => Promise<void>;
  addLocation: (name: string) => Promise<void>;
  findByBarcode: (code: string) => Promise<Item | null>;
  linkBarcode: (id: number, code: string) => Promise<void>;
}

const InventoryContext = createContext<InventoryValue | null>(null);

export function InventoryProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [nextItems, nextCategories, nextLocations] = await Promise.all([
      db.listItems(),
      db.listCategories(),
      db.listLocations(),
    ]);
    setItems(nextItems);
    setCategories(nextCategories);
    setLocations(nextLocations);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await seedIfNeeded();
      if (cancelled) return;
      await reload();
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const value = useMemo<InventoryValue>(
    () => ({
      items,
      categories,
      locations,
      loading,
      reload,
      addItem: async (draft) => {
        const id = await db.insertItem(draft);
        await reload();
        return id;
      },
      editItem: async (id, draft) => {
        await db.updateItem(id, draft);
        await reload();
      },
      removeItem: async (id) => {
        await db.deleteItem(id);
        await reload();
      },
      adjust: async (id, delta) => {
        // Update on screen first so the tap feels instant, then persist.
        setItems((prev) =>
          prev.map((i) => (i.id === id ? { ...i, current: Math.max(0, i.current + delta) } : i)),
        );
        await db.adjustQuantity(id, delta);
        await reload();
      },
      addCategory: async (name) => {
        await db.addCategory(name);
        await reload();
      },
      addLocation: async (name) => {
        await db.addLocation(name);
        await reload();
      },
      findByBarcode: db.findByBarcode,
      linkBarcode: async (id, code) => {
        await db.setBarcode(id, code);
        await reload();
      },
    }),
    [items, categories, locations, loading, reload],
  );

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory(): InventoryValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error('useInventory must be used inside an InventoryProvider');
  return ctx;
}
