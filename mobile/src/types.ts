/**
 * Core data types.
 *
 * One Item type covers both halves of the app:
 *   - 'consumable' (food, cleaning supplies) — tracked by amount, uses portion/expiry
 *   - 'durable'    (tools, spares, cables)   — tracked by count, uses location/photo
 */

export type ItemType = 'consumable' | 'durable';

export interface Item {
  id: number;
  name: string;
  category: string;
  location: string;
  type: ItemType;
  /** How much you have right now. */
  current: number;
  /** Low-stock threshold — at or below this, the item lands on the shopping list. */
  min: number;
  /** Consumables: the one-tap "USE" amount. */
  usage: number;
  /** How much a normal restock adds. */
  restock: number;
  unit: string;
  barcode: string;
  /** Consumables only, ISO yyyy-mm-dd. Empty when not tracked. */
  expiry: string;
  /** Durables mainly — a photo beats a description when hunting for something. */
  photoUri: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/** Everything except the fields the database fills in itself. */
export type ItemDraft = Omit<Item, 'id' | 'createdAt' | 'updatedAt'>;

export interface ShoppingTripItem {
  name: string;
  category: string;
  qty: number;
  unit: string;
}

export interface ShoppingTrip {
  id: number;
  date: string;
  items: ShoppingTripItem[];
}

export const DEFAULT_UNITS = ['g', 'kg', 'ml', 'l', 'pcs', 'pack'] as const;

export function emptyDraft(type: ItemType = 'consumable'): ItemDraft {
  return {
    name: '',
    category: '',
    location: '',
    type,
    current: 0,
    min: 0,
    usage: type === 'consumable' ? 0 : 1,
    restock: type === 'consumable' ? 0 : 1,
    unit: type === 'consumable' ? 'g' : 'pcs',
    barcode: '',
    expiry: '',
    photoUri: '',
    notes: '',
  };
}