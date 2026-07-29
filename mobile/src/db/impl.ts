import { sqliteStore } from './sqlite';
import type { Store } from './store';

/**
 * Native storage backend. Metro swaps this for `impl.web.ts` when bundling for
 * the browser, which is what keeps expo-sqlite's WASM out of the web bundle —
 * a runtime `Platform.OS` check would not, since the import happens regardless.
 */
export const store: Store = sqliteStore;
