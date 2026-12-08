import * as SQLite from 'expo-sqlite';
import type { Item, ItemDraft, ShoppingTrip } from '../types';
import type { Store } from './store';

const DB_NAME = 'inventory.db';

// Schema changes: add a new `if (current < N)` block in migrate() and bump
// user_version inside it. Never edit an old block — installs have already run it.

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = SQLite.openDatabaseAsync(DB_NAME).then(async (db) => {
      await db.execAsync('PRAGMA journal_mode = WAL;');
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await migrate(db);
      return db;
    });
  }
  return dbPromise;
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;

  if (current < 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS items (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        name        TEXT    NOT NULL,
        category    TEXT    NOT NULL DEFAULT '',
        location    TEXT    NOT NULL DEFAULT '',
        type        TEXT    NOT NULL DEFAULT 'consumable',
        current     REAL    NOT NULL DEFAULT 0,
        min_qty     REAL    NOT NULL DEFAULT 0,
        usage_qty   REAL    NOT NULL DEFAULT 0,
        restock_qty REAL    NOT NULL DEFAULT 0,
        unit        TEXT    NOT NULL DEFAULT 'g',
        barcode     TEXT    NOT NULL DEFAULT '',
        expiry      TEXT    NOT NULL DEFAULT '',
        photo_uri   TEXT    NOT NULL DEFAULT '',
        notes       TEXT    NOT NULL DEFAULT '',
        created_at  TEXT    NOT NULL,
        updated_at  TEXT    NOT NULL
      );

      -- Barcode lookup happens on every scan, so it must not table-scan.
      -- Partial index: most items have no barcode and would just bloat it.
      CREATE INDEX IF NOT EXISTS idx_items_barcode
        ON items (barcode) WHERE barcode <> '';
      CREATE INDEX IF NOT EXISTS idx_items_category ON items (category);
      CREATE INDEX IF NOT EXISTS idx_items_location ON items (location);

      CREATE TABLE IF NOT EXISTS categories (
        name       TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS locations (
        name       TEXT PRIMARY KEY,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS shopping_trips (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        date       TEXT NOT NULL,
        items_json TEXT NOT NULL
      );
    `);
    await db.execAsync(`PRAGMA user_version = 1`);
  }

  if (current < 2) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    await db.execAsync(`PRAGMA user_version = 2`);
  }
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM settings WHERE key = ?', key,
  );
  return row?.value ?? fallback;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key, value,
  );
}

/** Maps a database row onto the Item shape used throughout the app. */
type ItemRow = {
  id: number;
  name: string;
  category: string;
  location: string;
  type: string;
  current: number;
  min_qty: number;
  usage_qty: number;
  restock_qty: number;
  unit: string;
  barcode: string;
  expiry: string;
  photo_uri: string;
  notes: string;
  created_at: string;
  updated_at: string;
};

function toItem(r: ItemRow): Item {
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    location: r.location,
    type: r.type === 'durable' ? 'durable' : 'consumable',
    current: r.current,
    min: r.min_qty,
    usage: r.usage_qty,
    restock: r.restock_qty,
    unit: r.unit,
    barcode: r.barcode,
    expiry: r.expiry,
    photoUri: r.photo_uri,
    notes: r.notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function listItems(): Promise<Item[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ItemRow>('SELECT * FROM items ORDER BY name COLLATE NOCASE');
  return rows.map(toItem);
}

export async function findByBarcode(barcode: string): Promise<Item | null> {
  if (!barcode) return null;
  const db = await getDb();
  const row = await db.getFirstAsync<ItemRow>('SELECT * FROM items WHERE barcode = ?', barcode);
  return row ? toItem(row) : null;
}

export async function insertItem(draft: ItemDraft): Promise<number> {
  const db = await getDb();
  const now = new Date().toISOString();
  const res = await db.runAsync(
    `INSERT INTO items
       (name, category, location, type, current, min_qty, usage_qty, restock_qty,
        unit, barcode, expiry, photo_uri, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    draft.name, draft.category, draft.location, draft.type,
    draft.current, draft.min, draft.usage, draft.restock,
    draft.unit, draft.barcode, draft.expiry, draft.photoUri, draft.notes,
    now, now,
  );
  return res.lastInsertRowId;
}

export async function updateItem(id: number, draft: ItemDraft): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE items SET
       name = ?, category = ?, location = ?, type = ?, current = ?, min_qty = ?,
       usage_qty = ?, restock_qty = ?, unit = ?, barcode = ?, expiry = ?,
       photo_uri = ?, notes = ?, updated_at = ?
     WHERE id = ?`,
    draft.name, draft.category, draft.location, draft.type,
    draft.current, draft.min, draft.usage, draft.restock,
    draft.unit, draft.barcode, draft.expiry, draft.photoUri, draft.notes,
    new Date().toISOString(), id,
  );
}

export async function deleteItem(id: number): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM items WHERE id = ?', id);
}

/**
 * Adjusts stock by `delta`, clamped at zero so a double-tap can never go negative.
 * Done in SQL rather than read-modify-write so two quick taps can't race.
 */
export async function adjustQuantity(id: number, delta: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE items
       SET current = MAX(0, current + ?), updated_at = ?
     WHERE id = ?`,
    delta, new Date().toISOString(), id,
  );
}

/** Links a scanned code to an existing item, so the next scan resolves it. */
export async function setBarcode(id: number, barcode: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE items SET barcode = ?, updated_at = ? WHERE id = ?',
    barcode, new Date().toISOString(), id,
  );
}

export async function listCategories(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM categories ORDER BY sort_order, name COLLATE NOCASE',
  );
  return rows.map((r) => r.name);
}

export async function removeLocation(name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM locations WHERE name = ?', name);
}

export async function removeCategory(name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM categories WHERE name = ?', name);
}

export async function listLocations(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ name: string }>(
    'SELECT name FROM locations ORDER BY sort_order, name COLLATE NOCASE',
  );
  return rows.map((r) => r.name);
}

export async function addCategory(name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR IGNORE INTO categories (name) VALUES (?)', name);
}

export async function addLocation(name: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR IGNORE INTO locations (name) VALUES (?)', name);
}

export async function listTrips(): Promise<ShoppingTrip[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; date: string; items_json: string }>(
    'SELECT * FROM shopping_trips ORDER BY date DESC',
  );
  return rows.map((r) => ({ id: r.id, date: r.date, items: JSON.parse(r.items_json) }));
}

export async function recordTrip(trip: Omit<ShoppingTrip, 'id'>): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO shopping_trips (date, items_json) VALUES (?, ?)',
    trip.date, JSON.stringify(trip.items),
  );
}

/**
 * Wipes the inventory and writes the supplied one in its place, inside a single
 * transaction so a failed restore cannot leave you with half a pantry.
 */
export async function replaceAll(
  items: ItemDraft[],
  categories: string[],
  locations: string[],
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM items');
    await db.runAsync('DELETE FROM categories');
    await db.runAsync('DELETE FROM locations');

    for (let i = 0; i < categories.length; i++) {
      await db.runAsync(
        'INSERT OR IGNORE INTO categories (name, sort_order) VALUES (?, ?)', categories[i], i,
      );
    }
    for (let i = 0; i < locations.length; i++) {
      await db.runAsync(
        'INSERT OR IGNORE INTO locations (name, sort_order) VALUES (?, ?)', locations[i], i,
      );
    }
    for (const d of items) {
      await db.runAsync(
        `INSERT INTO items
           (name, category, location, type, current, min_qty, usage_qty, restock_qty,
            unit, barcode, expiry, photo_uri, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        d.name, d.category, d.location, d.type,
        d.current, d.min, d.usage, d.restock,
        d.unit, d.barcode, d.expiry, d.photoUri, d.notes, now, now,
      );
    }
  });
}

export async function isEmpty(): Promise<boolean> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM items');
  return (row?.n ?? 0) === 0;
}

export const sqliteStore: Store = {
  listItems,
  findByBarcode,
  insertItem,
  updateItem,
  deleteItem,
  adjustQuantity,
  setBarcode,
  listCategories,
  listLocations,
  addCategory,
  addLocation,
  removeLocation,
  removeCategory,
  listTrips,
  recordTrip,
  replaceAll,
  isEmpty,
  getSetting,
  setSetting,
};
