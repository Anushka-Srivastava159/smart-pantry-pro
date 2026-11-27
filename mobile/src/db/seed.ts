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
}

const categoryLocations: Record<string, string> = data.categoryLocations;
const packs: Array<{ version: number; items: StarterItem[] }> = data.packs;

function toDraft(i: StarterItem): ItemDraft {
  return {
    ...i,
    location: categoryLocations[i.category] ?? data.defaultLocation,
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
  }
  await db.setSetting('starterPackVersion', String(pending[pending.length - 1].version));
}
