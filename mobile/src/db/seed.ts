import * as db from './index';
import type { ItemDraft } from '../types';

/**
 * Starter categories and locations. These are only defaults — the app lets you
 * add your own, and seeding never overwrites what is already there.
 */
const CATEGORIES = [
  // Kitchen / pantry
  'Atta & Grains',
  'Dals & Pulses',
  'Spices & Masalas',
  'Oils, Ghee & Tadka',
  'Rice & Poha',
  'Dairy & Cold',
  'Snacks',
  'Other Essentials',
  // Rest of the house
  'Cleaning Supplies',
  'Toiletries',
  'Medicine',
  'Tools & Hardware',
  'Electronics & Cables',
  'Stationery',
];

const LOCATIONS = [
  'Kitchen Pantry',
  'Kitchen Cabinet',
  'Fridge',
  'Freezer',
  'Bathroom',
  'Bedroom',
  'Living Room',
  'Storage / Loft',
  'Garage',
  'Desk',
];

/** The prototype's starter pantry, so a fresh install is not an empty screen. */
const STARTER_ITEMS: Array<[string, string, number, number, number, number, string]> = [
  // name, category, current, min, usage, restock, unit
  ['Chakki Atta', 'Atta & Grains', 5000, 2000, 500, 5000, 'g'],
  ['Toor Dal', 'Dals & Pulses', 1000, 500, 200, 1000, 'g'],
  ['Moong Dal', 'Dals & Pulses', 1000, 300, 200, 1000, 'g'],
  ['Turmeric Powder', 'Spices & Masalas', 200, 50, 10, 200, 'g'],
  ['Red Chilli Powder', 'Spices & Masalas', 200, 50, 10, 200, 'g'],
  ['Garam Masala', 'Spices & Masalas', 100, 30, 5, 100, 'g'],
  ['Mustard Oil', 'Oils, Ghee & Tadka', 1000, 300, 50, 1000, 'ml'],
  ['Desi Ghee', 'Oils, Ghee & Tadka', 500, 200, 30, 500, 'ml'],
  ['Basmati Rice', 'Rice & Poha', 5000, 1000, 400, 5000, 'g'],
  ['Poha (Flattened Rice)', 'Rice & Poha', 1000, 300, 200, 1000, 'g'],
  ['Milk', 'Dairy & Cold', 1000, 500, 250, 1000, 'ml'],
  ['Tea Leaves (Chai Patti)', 'Other Essentials', 500, 100, 20, 500, 'g'],
  ['Sugar', 'Other Essentials', 1000, 300, 50, 1000, 'g'],
];

/**
 * Populates defaults on first launch. Safe to call on every start: adding a
 * category or location that already exists is a no-op, and items are only
 * seeded into a genuinely empty inventory.
 */
export async function seedIfNeeded(): Promise<void> {
  for (const name of CATEGORIES) await db.addCategory(name);
  for (const name of LOCATIONS) await db.addLocation(name);

  if (!(await db.isEmpty())) return;

  for (const [name, category, current, min, usage, restock, unit] of STARTER_ITEMS) {
    const draft: ItemDraft = {
      name,
      category,
      location: 'Kitchen Pantry',
      type: 'consumable',
      current,
      min,
      usage,
      restock,
      unit,
      barcode: '',
      expiry: '',
      photoUri: '',
      notes: '',
    };
    await db.insertItem(draft);
  }
}
