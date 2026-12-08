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
const packs: { version: number; items: StarterItem[]; moves?: StarterMove[] }[] = data.packs;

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
 * Moves everything from a retired room name to its replacement: items, boxes
 * and a colour the user picked. Does nothing once no old name is left.
 */
async function renameRooms(): Promise<void> {
  const renames: Record<string, string> = data.renamedLocations;
  const old = (await db.listLocations()).filter((l) => l in renames);
  if (old.length === 0) return;

  for (const item of await db.listItems()) {
    if (!(item.location in renames)) continue;
    const { id, createdAt, updatedAt, ...draft } = item;
    await db.updateItem(id, { ...draft, location: renames[item.location] });
  }
  const boxes: { room: string }[] = JSON.parse(await db.getSetting('boxes', '[]'));
  await db.setSetting('boxes', JSON.stringify(boxes.map((b) => ({ ...b, room: renames[b.room] ?? b.room }))));
  const colors: Record<string, string> = JSON.parse(await db.getSetting('roomColors', '{}'));
  for (const name of old) {
    if (colors[name]) colors[renames[name]] ??= colors[name];
    delete colors[name];
  }
  await db.setSetting('roomColors', JSON.stringify(colors));
  // Last, so an interrupted run is picked up again on the next start.
  for (const name of old) await db.removeLocation(name);
}

/** Moves items from a retired category name to its replacement, then drops the old name. */
async function renameCategories(): Promise<void> {
  const renames: Record<string, string> = data.renamedCategories;
  const old = (await db.listCategories()).filter((c) => c in renames);
  if (old.length === 0) return;

  for (const item of await db.listItems()) {
    if (!(item.category in renames)) continue;
    const { id, createdAt, updatedAt, ...draft } = item;
    await db.updateItem(id, { ...draft, category: renames[item.category] });
  }
  // Last, so an interrupted run is picked up again on the next start.
  for (const name of old) await db.removeCategory(name);
}

interface ItemFix {
  version: number;
  rename: Record<string, string | undefined>;
  split: { from: string; name: string; location: string }[];
  move: { name: string; from: string; to: string }[];
}

const itemFixes: ItemFix[] = data.itemFixes;

/**
 * One-time corrections to items an install already has, applied once each in
 * version order. Only items still under their old name (or in their old room)
 * are touched, and a rename never makes a second item with the same name.
 */
async function fixItems(): Promise<void> {
  const done = parseInt(await db.getSetting('itemFixesVersion', '0'), 10) || 0;
  const pending = itemFixes.filter((f) => f.version > done).sort((a, b) => a.version - b.version);
  for (const fix of pending) {
    await applyFix(fix);
    await db.setSetting('itemFixesVersion', String(fix.version));
  }
}

async function applyFix(fixes: ItemFix): Promise<void> {
  const rename = fixes.rename;
  const have = new Set((await db.listItems()).map((i) => i.name));

  for (const item of await db.listItems()) {
    const { id, createdAt, updatedAt, ...draft } = item;
    for (const part of fixes.split) {
      if (part.from === item.name && !have.has(part.name)) {
        await db.insertItem({ ...draft, name: part.name, location: part.location, barcode: '' });
        have.add(part.name);
      }
    }
    const move = fixes.move.find((m) => m.name === item.name && m.from === item.location);
    const to = rename[item.name];
    const newName = to && !have.has(to) ? to : item.name;
    if (move || newName !== item.name) {
      await db.updateItem(id, { ...draft, name: newName, location: move?.to ?? item.location });
      have.add(newName);
    }
  }
}

/**
 * Populates defaults. Safe to call on every start: categories and locations
 * that exist are a no-op, and each pack is applied once per install, adding only
 * the items whose names are missing. An item you delete later stays deleted.
 */
export async function seedIfNeeded(): Promise<void> {
  for (const name of data.categories) await db.addCategory(name);
  for (const name of data.locations) await db.addLocation(name);
  await renameRooms();
  await renameCategories();
  await fixItems();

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
