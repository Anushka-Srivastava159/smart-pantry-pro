import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import * as db from './db';
import type { Item, ItemDraft, ItemType } from './types';

const BACKUP_VERSION = 2;

/** Settings that are part of the inventory, not preferences of one device. */
const BACKED_UP_SETTINGS = ['boxes', 'roomColors'] as const;

interface BackupFile {
  app: 'home-inventory';
  version: number;
  exportedAt: string;
  categories: string[];
  locations: string[];
  items: ItemDraft[];
  /** Saved settings as stored (JSON text). Missing from version 1 backups. */
  settings?: Record<string, string>;
}

/**
 * Saves a JSON backup: the website downloads it, the phone app opens the system
 * share sheet.
 */
export async function exportBackup(): Promise<{ shared: boolean; count: number }> {
  const [items, categories, locations] = await Promise.all([
    db.listItems(),
    db.listCategories(),
    db.listLocations(),
  ]);

  const settings: Record<string, string> = {};
  for (const key of BACKED_UP_SETTINGS) {
    const value = await db.getSetting(key, '');
    if (value) settings[key] = value;
  }

  const payload: BackupFile = {
    app: 'home-inventory',
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    categories,
    locations,
    items: items.map(stripIds),
    settings,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const name = `home-inventory-${stamp}.json`;
  const json = JSON.stringify(payload, null, 2);

  // The phone file system does not exist in a browser.
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return { shared: true, count: items.length };
  }

  const file = new File(Paths.cache, name);
  // A backup from earlier the same day would otherwise collide.
  if (file.exists) file.delete();
  file.create();
  file.write(json);

  if (!(await Sharing.isAvailableAsync())) {
    return { shared: false, count: items.length };
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Save your inventory backup',
  });
  return { shared: true, count: items.length };
}

function stripIds(item: Item): ItemDraft {
  const { id, createdAt, updatedAt, ...rest } = item;
  return rest;
}

/**
 * Reads a backup the user picks and replaces the current inventory with it.
 * Returns null if they cancelled.
 */
export async function importBackup(): Promise<{ count: number } | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', '*/*'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;

  const asset = picked.assets[0];
  const raw =
    Platform.OS === 'web'
      ? await (asset.file ? asset.file.text() : (await fetch(asset.uri)).text())
      : new File(asset.uri).textSync();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('That file is not valid JSON.');
  }

  const { items, categories, locations } = normalise(parsed);
  if (items.length === 0) {
    throw new Error('No items found in that file.');
  }

  await db.replaceAll(items, categories, locations);

  const settings = (parsed as Partial<BackupFile> | null)?.settings;
  for (const key of BACKED_UP_SETTINGS) {
    const value = settings?.[key];
    if (typeof value === 'string') await db.setSetting(key, value);
  }
  return { count: items.length };
}

/**
 * Accepts either a backup this app wrote, or a raw export from the original
 * `index.html` prototype, whose items look like
 * `{ name, category, current, min, usage, restock, unit, barcode }`.
 */
function normalise(input: unknown): {
  items: ItemDraft[];
  categories: string[];
  locations: string[];
} {
  const root = (input ?? {}) as Record<string, unknown>;

  // The prototype could also be exported as a bare array of items.
  const rawItems: unknown[] = Array.isArray(input)
    ? input
    : Array.isArray(root.items)
      ? (root.items as unknown[])
      : [];

  const items = rawItems
    .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
    .map(toDraft)
    .filter((d) => d.name.length > 0);

  const categories = strings(root.categories);
  const locations = strings(root.locations);

  return {
    items,
    // Fall back to whatever the items themselves reference, so a prototype
    // export without a category list still ends up with usable filters.
    categories: categories.length ? categories : unique(items.map((i) => i.category)),
    locations: locations.length ? locations : unique(items.map((i) => i.location)),
  };
}

function toDraft(r: Record<string, unknown>): ItemDraft {
  const type: ItemType = r.type === 'durable' ? 'durable' : 'consumable';
  return {
    name: str(r.name),
    category: str(r.category),
    location: str(r.location),
    type,
    current: num(r.current),
    min: num(r.min),
    usage: num(r.usage),
    restock: num(r.restock),
    unit: str(r.unit) || (type === 'durable' ? 'pcs' : 'g'),
    barcode: str(r.barcode),
    expiry: str(r.expiry),
    photoUri: str(r.photoUri),
    notes: str(r.notes),
  };
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : 0;
};

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

const unique = (v: string[]): string[] => Array.from(new Set(v.filter(Boolean))).sort();
