import { store } from './impl';

/**
 * The app's single storage entry point. Which backend `store` resolves to is
 * decided by Metro at bundle time — SQLite on the phone, localStorage on web.
 */
export const {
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
} = store;

export type { Store } from './store';
