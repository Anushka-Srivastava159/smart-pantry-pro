# Home Inventory

An offline-first Android app for tracking what's in your house — pantry food you use up,
and durable things you need to find again.

Instead of weighing anything, each item has a **usage portion**. Scan its barcode and that
portion is subtracted. When stock drops to your low-stock level, the item appears on the
shopping list by itself.

## Quick start

```bash
cd mobile
npm install
npm run web      # preview in a browser at http://localhost:8081
npm start        # run on a phone via the Expo Go app
```

The browser preview is for checking layout and flow. Barcode scanning and expiry
notifications are phone-only.

## Project layout

```
mobile/
  App.tsx                  tab navigation and providers
  src/
    types.ts               the Item model shared by every screen
    theme.ts               colours, spacing, and stock/expiry formatting
    notifications.ts       scheduling for expiry reminders
    backup.ts              JSON export and restore
    db/
      store.ts             the storage interface both backends implement
      sqlite.ts            SQLite backend (phone)
      web.ts               localStorage backend (browser preview)
      impl.ts              picks the backend — Metro swaps in impl.web.ts for web
      index.ts             the single entry point the app imports
      seed.ts              default categories, locations and starter items
    state/
      InventoryContext.tsx loads items once and shares them across screens
    components/
      ItemForm.tsx         add/edit sheet, adapts to item type
    screens/
      InventoryScreen.tsx  list, search, filters, one-tap USE
      ShoppingScreen.tsx   low-stock items, tick to restock
      ScanScreen.tsx       camera, barcode lookup, link-unknown-code
      SettingsScreen.tsx   reminders and backup
index.html                 the original browser prototype (superseded)
```

## How it works

**One item model, two kinds of thing.** Every item has a `type` of `consumable` or
`durable`. Consumables (food, cleaning supplies) track amount, portion and expiry, and
group by category. Durables (tools, cables, spares) track count and location, and group
by where they live — you find a screwdriver by remembering the drawer, not the category.

**Storage is chosen at build time, not runtime.** `db/impl.ts` exports the SQLite backend;
Metro substitutes `db/impl.web.ts` when bundling for web. A runtime check would not work
here, because merely *importing* `expo-sqlite` pulls a WASM file into the web bundle that
cannot resolve.

**Stock changes happen in SQL**, as `MAX(0, current + ?)`, so two fast taps cannot race
each other and stock can never go negative.

**The shopping list is derived, never stored.** It is `items.filter(i => i.current <= i.min)`,
so it can never drift out of sync with the inventory.

## Data and backups

Everything is stored on the device. There is no account, no server, and nothing leaves the
phone unless you export it.

That means **a lost phone is a lost inventory** — use Settings → Export backup regularly.
Restore accepts both this app's backups and a JSON export from the old `index.html`
prototype.

## Building for Android

Builds run in Expo's cloud, so no Android Studio or Java setup is needed.

```bash
npm install -g eas-cli
cd mobile
eas login
eas build -p android --profile preview      # installable .apk for testing
eas build -p android --profile production   # .aab for the Play Store
```

`preview` produces an APK you can install directly on a phone. `production` produces the
app bundle Google Play requires.

### Before publishing

- A Play Console developer account costs a one-time **$25**
- New personal accounts must run a **closed test with 12 testers for 14 days** before
  production release — start that clock early
- A privacy policy URL is required even for an offline app
- `android.package` in `app.json` is **permanent** once published and can never be changed

## Tech

Expo SDK 57, React Native 0.86, TypeScript, expo-sqlite, expo-camera, expo-notifications.

## License

MIT, see [LICENSE](LICENSE).
