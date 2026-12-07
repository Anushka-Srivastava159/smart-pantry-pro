/**
 * Core data types.
 *
 * One Item type covers both halves of the app:
 *   - 'consumable' (food, cleaning supplies) — tracked by amount, uses portion/expiry
 *   - 'durable'    (tools, spares, cables)   — tracked by count, uses location/photo
 */

import starterData from "./db/starter-data.json";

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

/** Unit choices in the item form; edit them in db/starter-data.json. */
export const DEFAULT_UNITS: readonly string[] = starterData.units;

/**
 * Every amount on an item — current, min, usage, restock — is stored in that
 * item'''s own unit, so switching the unit has to rescale them all. Units outside
 * this table (pcs, pack) and cross-family swaps (g to ml) have no sensible
 * factor, so the numbers are left exactly as they are.
 */
const UNIT_SCALE: Record<string, { family: string; perBase: number }> = {
  g: { family: 'mass', perBase: 1 },
  kg: { family: 'mass', perBase: 1000 },
  ml: { family: 'volume', perBase: 1 },
  l: { family: 'volume', perBase: 1000 },
};

/** Converts an amount between units, or returns it untouched when it cannot. */
export function convertQty(n: number, from: string, to: string): number {
  const a = UNIT_SCALE[from];
  const b = UNIT_SCALE[to];
  if (!a || !b || a.family !== b.family || from === to) return n;
  // Three decimals keeps 1 g readable as 0.001 kg without float dust.
  return Math.round(((n * a.perBase) / b.perBase) * 1000) / 1000;
}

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
/**
 * A storage box. Items live in a box by using its code as their location; the
 * box itself belongs to a room, which gives it a colour and a place in By-room view.
 */
export interface Box {
  /** Short, stable id printed on the label's QR code, e.g. "BOX-01". */
  code: string;
  name: string;
  room: string;
}

/** Next free "BOX-nn" code given the codes already in use. */
export function nextBoxCode(used: string[]): string {
  const taken = new Set(used.map((c) => c.toUpperCase()));
  for (let n = 1; n < 10000; n++) {
    const code = `BOX-${String(n).padStart(2, '0')}`;
    if (!taken.has(code)) return code;
  }
  return `BOX-${Date.now()}`;
}
