import type { Item, ItemDraft, ShoppingTrip } from '../types';

/**
 * The storage contract every platform implements.
 *
 * SQLite backs the phone; the browser preview uses localStorage, because
 * expo-sqlite's web build is alpha and needs SharedArrayBuffer headers the dev
 * server does not set.
 */
export interface Store {
  listItems(): Promise<Item[]>;
  findByBarcode(barcode: string): Promise<Item | null>;
  insertItem(draft: ItemDraft): Promise<number>;
  updateItem(id: number, draft: ItemDraft): Promise<void>;
  deleteItem(id: number): Promise<void>;
  adjustQuantity(id: number, delta: number): Promise<void>;
  setBarcode(id: number, barcode: string): Promise<void>;

  listCategories(): Promise<string[]>;
  listLocations(): Promise<string[]>;
  addCategory(name: string): Promise<void>;
  addLocation(name: string): Promise<void>;
  removeLocation(name: string): Promise<void>;
  removeCategory(name: string): Promise<void>;

  listTrips(): Promise<ShoppingTrip[]>;
  recordTrip(trip: Omit<ShoppingTrip, 'id'>): Promise<void>;

  replaceAll(items: ItemDraft[], categories: string[], locations: string[]): Promise<void>;
  isEmpty(): Promise<boolean>;

  getSetting(key: string, fallback: string): Promise<string>;
  setSetting(key: string, value: string): Promise<void>;
}
