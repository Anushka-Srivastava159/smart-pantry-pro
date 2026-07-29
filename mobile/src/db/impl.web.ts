import { webStore } from './web';
import type { Store } from './store';

/** Browser-preview storage backend. See `impl.ts` for why this file exists. */
export const store: Store = webStore;
