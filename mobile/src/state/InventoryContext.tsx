import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as db from '../db';
import { seedIfNeeded } from '../db/seed';
import starterData from '../db/starter-data.json';
import { fallbackRoomColor } from '../theme';
import { nextBoxCode, type Box, type Item, type ItemDraft } from '../types';

const ROOM_COLORS_KEY = 'roomColors';
const BOXES_KEY = 'boxes';
const defaultRoomColors: Record<string, string> = starterData.roomColors;

interface InventoryValue {
  items: Item[];
  categories: string[];
  locations: string[];
  /** The colour for a room (a location), falling back to a stable default. */
  colorForRoom: (name: string) => string;
  setRoomColor: (name: string, color: string) => Promise<void>;
  boxes: Box[];
  /** The room an item's location belongs to: its box's room, or the location itself. */
  roomOf: (location: string) => string;
  /** A readable name for a location: "BOX-01 · Winter clothes" for boxes. */
  locationLabel: (location: string) => string;
  addBoxes: (count: number, room: string) => Promise<Box[]>;
  addBox: (name: string, room: string) => Promise<Box>;
  updateBox: (code: string, patch: Partial<Pick<Box, 'name' | 'room'>>) => Promise<void>;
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
  const [roomColors, setRoomColors] = useState<Record<string, string>>(defaultRoomColors);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [nextItems, nextCategories, nextLocations, savedColors, savedBoxes] = await Promise.all([
      db.listItems(),
      db.listCategories(),
      db.listLocations(),
      db.getSetting(ROOM_COLORS_KEY, '{}'),
      db.getSetting(BOXES_KEY, '[]'),
    ]);
    try {
      setBoxes(JSON.parse(savedBoxes));
    } catch {
      setBoxes([]);
    }
    setItems(nextItems);
    setCategories(nextCategories);
    setLocations(nextLocations);
    try {
      setRoomColors({ ...defaultRoomColors, ...JSON.parse(savedColors) });
    } catch {
      setRoomColors(defaultRoomColors);
    }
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
      colorForRoom: (name) => {
        const room = boxes.find((b) => b.code === name)?.room ?? name;
        return roomColors[room] ?? fallbackRoomColor(room);
      },
      boxes,
      roomOf: (location) => boxes.find((b) => b.code === location)?.room ?? location,
      locationLabel: (location) => {
        const box = boxes.find((b) => b.code === location);
        return box ? `${box.code} · ${box.name}` : location;
      },
      addBoxes: async (count, room) => {
        const saved: Box[] = JSON.parse(await db.getSetting(BOXES_KEY, '[]'));
        const created: Box[] = [];
        for (let i = 0; i < count; i++) {
          const code = nextBoxCode([...saved, ...created].map((b) => b.code));
          created.push({ code, name: `Box ${parseInt(code.slice(4), 10) || code.slice(4)}`, room });
        }
        await db.setSetting(BOXES_KEY, JSON.stringify([...saved, ...created]));
        for (const b of created) await db.addLocation(b.code);
        await reload();
        return created;
      },
      addBox: async (name, room) => {
        const saved: Box[] = JSON.parse(await db.getSetting(BOXES_KEY, '[]'));
        const box: Box = { code: nextBoxCode(saved.map((b) => b.code)), name: name.trim() || 'Box', room };
        await db.setSetting(BOXES_KEY, JSON.stringify([...saved, box]));
        await db.addLocation(box.code);
        await reload();
        return box;
      },
      updateBox: async (code, patch) => {
        const saved: Box[] = JSON.parse(await db.getSetting(BOXES_KEY, '[]'));
        await db.setSetting(
          BOXES_KEY,
          JSON.stringify(saved.map((b) => (b.code === code ? { ...b, ...patch } : b))),
        );
        await reload();
      },
      setRoomColor: async (name, color) => {
        const next = { ...roomColors, [name]: color };
        setRoomColors(next);
        // Only the user's own choices are saved; defaults come from the data file.
        const saved = JSON.parse(await db.getSetting(ROOM_COLORS_KEY, '{}'));
        await db.setSetting(ROOM_COLORS_KEY, JSON.stringify({ ...saved, [name]: color }));
      },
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
    [items, categories, locations, roomColors, boxes, loading, reload],
  );

  return <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>;
}

export function useInventory(): InventoryValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error('useInventory must be used inside an InventoryProvider');
  return ctx;
}
