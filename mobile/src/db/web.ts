import type { Item, ShoppingTrip } from '../types';
import type { Store } from './store';

/**
 * Browser-preview storage. Mirrors the SQLite store's behaviour closely enough
 * to exercise the UI, but it is a preview only — the phone build is the real
 * one, and the two do not share data.
 */

const KEY = {
  items: 'home-inventory:items',
  categories: 'home-inventory:categories',
  locations: 'home-inventory:locations',
  trips: 'home-inventory:trips',
  settings: 'home-inventory:settings',
  nextId: 'home-inventory:nextId',
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function nextId(): number {
  const id = read<number>(KEY.nextId, 1);
  write(KEY.nextId, id + 1);
  return id;
}

const items = () => read<Item[]>(KEY.items, []);
const saveItems = (v: Item[]) => write(KEY.items, v);

// Ask the browser not to evict this site's data under storage pressure. Without
// it, localStorage is "best effort" and can be cleared when the device is low
// on space. Silently ignored where unsupported or declined.
if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
  navigator.storage.persist().catch(() => {});
}

export const webStore: Store = {
  async listItems() {
    return items().sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  },

  async findByBarcode(barcode) {
    if (!barcode) return null;
    return items().find((i) => i.barcode === barcode) ?? null;
  },

  async insertItem(draft) {
    const now = new Date().toISOString();
    const id = nextId();
    saveItems([...items(), { ...draft, id, createdAt: now, updatedAt: now }]);
    return id;
  },

  async updateItem(id, draft) {
    saveItems(
      items().map((i) =>
        i.id === id ? { ...draft, id, createdAt: i.createdAt, updatedAt: new Date().toISOString() } : i,
      ),
    );
  },

  async deleteItem(id) {
    saveItems(items().filter((i) => i.id !== id));
  },

  async adjustQuantity(id, delta) {
    saveItems(
      items().map((i) =>
        i.id === id
          ? { ...i, current: Math.max(0, i.current + delta), updatedAt: new Date().toISOString() }
          : i,
      ),
    );
  },

  async setBarcode(id, barcode) {
    saveItems(
      items().map((i) =>
        i.id === id ? { ...i, barcode, updatedAt: new Date().toISOString() } : i,
      ),
    );
  },

  async listCategories() {
    return read<string[]>(KEY.categories, []);
  },

  async listLocations() {
    return read<string[]>(KEY.locations, []);
  },

  async addCategory(name) {
    const all = read<string[]>(KEY.categories, []);
    if (!all.includes(name)) write(KEY.categories, [...all, name]);
  },

  async removeLocation(name) {
    write(KEY.locations, read<string[]>(KEY.locations, []).filter((l) => l !== name));
  },

  async removeCategory(name) {
    write(KEY.categories, read<string[]>(KEY.categories, []).filter((c) => c !== name));
  },

  async addLocation(name) {
    const all = read<string[]>(KEY.locations, []);
    if (!all.includes(name)) write(KEY.locations, [...all, name]);
  },

  async listTrips() {
    return read<ShoppingTrip[]>(KEY.trips, []).sort((a, b) => b.date.localeCompare(a.date));
  },

  async recordTrip(trip) {
    write(KEY.trips, [{ ...trip, id: nextId() }, ...read<ShoppingTrip[]>(KEY.trips, [])]);
  },

  async replaceAll(drafts, categories, locations) {
    const now = new Date().toISOString();
    saveItems(drafts.map((d) => ({ ...d, id: nextId(), createdAt: now, updatedAt: now })));
    write(KEY.categories, categories);
    write(KEY.locations, locations);
  },

  async isEmpty() {
    return items().length === 0;
  },

  async getSetting(key, fallback) {
    return read<Record<string, string>>(KEY.settings, {})[key] ?? fallback;
  },

  async setSetting(key, value) {
    write(KEY.settings, { ...read<Record<string, string>>(KEY.settings, {}), [key]: value });
  },
};
