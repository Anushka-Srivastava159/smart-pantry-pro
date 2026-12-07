import * as db from './index';
import type { ItemDraft } from '../types';
import data from './starter-data.json';

/**
 * Starter categories, locations and items all live in starter-data.json, not in
 * code. Edit that file to change what a fresh install (or a new pack) contains.
 */

interface StarterItem {
  name: string;
  category: string;
  current: number;
  min: number;
  usage: number;
  restock: number;
  unit: string;
  /** Overrides the room that its category would otherwise give it. */
  location?: string;
}

interface StarterMove {
  name: string;
  from: string;
  to: string;
}

const categoryLocations: Record<string, string> = data.categoryLocations;
const packs: Array<{ version: number; items: StarterItem[]; moves?: StarterMove[] }> = data.packs;

function toDraft(i: StarterItem): ItemDraft {
  return {
    ...i,
    location: i.location ?? categoryLocations[i.category] ?? data.defaultLocation,
    type: 'consumable',
    barcode: '',
    expiry: '',
    photoUri: '',
    notes: '',
  };
}

/**
 * Populates defaults. Safe to call on every start: categories and locations
 * that exist are a no-op, and each pack is applied once per install, adding only
 * the items whose names are missing. An item you delete later stays deleted.
 */
export async function seedIfNeeded(): Promise<void> {
  for (const name of data.categories) await db.addCategory(name);
  for (const name of data.locations) await db.addLocation(name);

  let applied = parseInt(await db.getSetting('starterPackVersion', '0'), 10) || 0;
  // An inventory from before packs existed already holds pack 1 (or the user
  // deleted it on purpose), so never re-add it.
  if (applied === 0 && !(await db.isEmpty())) applied = 1;

  const pending = packs.filter((p) => p.version > applied).sort((a, b) => a.version - b.version);
  if (pending.length === 0) return;

  const have = new Set((await db.listItems()).map((i) => i.name.trim().toLowerCase()));
  for (const pack of pending) {
    for (const item of pack.items) {
      if (have.has(item.name.toLowerCase())) continue;
      await db.insertItem(toDraft(item));
      have.add(item.name.toLowerCase());
    }
    // Relocate an item only while it still sits in its old default room, so a
    // place the user chose themselves is never overridden.
    for (const move of pack.moves ?? []) {
      const existing = (await db.listItems()).find(
        (i) => i.name.trim().toLowerCase() === move.name.toLowerCase() && i.location === move.from,
      );
      if (!existing) continue;
      const { id, createdAt, updatedAt, ...draft } = existing;
      await db.updateItem(id, { ...draft, location: move.to });
    }
  }
  await db.setSetting('starterPackVersion', String(pending[pending.length - 1].version));
}
