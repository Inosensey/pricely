import Dexie, { type Table } from 'dexie'
import type {
  Business,
  ItemHistoryEntry,
  Product,
  ProductTemplate,
  SavedChannel,
  Scenario,
  SettingRow,
  SharedExpense,
  SharedHistoryEntry,
  Snapshot,
} from './types'

/**
 * IndexedDB, explained in one paragraph:
 * the browser gives every website its own little database. It holds "object
 * stores" (Dexie calls them tables) full of JavaScript objects. It is built
 * into the browser, free, works offline, and survives closing the tab.
 * Dexie is a friendly wrapper, because raw IndexedDB is verbose and callback-based.
 *
 * WHAT GOES IN `.stores()`:
 * Only the primary key and the fields you want to SEARCH or SORT by.
 * It is NOT a list of all fields. Objects can hold any other fields, and
 * nested data (like `lines`) is stored as is, with no extra table needed.
 *
 *   'id, status, name, updatedAt'
 *    ^^  ^^^^^^^^^^^^^^^^^^^^^^^
 *    |   indexes: fast to query, e.g. where('status').equals('active')
 *    primary key (first one listed)
 *
 * WHY cost lines live inside the product instead of their own table:
 * a product and its lines are always read and saved together, and a
 * document is simpler and faster for that. If we later need to search
 * across all lines (e.g. "which products use flour?"), we can add a
 * table in a new version.
 *
 * MIGRATIONS: when the shape of the stores changes, DON'T edit version(1).
 * Add version(2) with the new stores, and Dexie upgrades existing users'
 * data automatically. Example for later (history snapshots):
 *
 *   this.version(2).stores({ snapshots: 'id, productId, createdAt' })
 */
/** The name given to the first business (and to the one made for data that existed before businesses). */
export const DEFAULT_BUSINESS_NAME = 'My business'

export class CostingDB extends Dexie {
  products!: Table<Product, string>
  channels!: Table<SavedChannel, string>
  settings!: Table<SettingRow, string>
  templates!: Table<ProductTemplate, string>
  sharedExpenses!: Table<SharedExpense, string>
  businesses!: Table<Business, string>
  itemHistory!: Table<ItemHistoryEntry, string>
  sharedHistory!: Table<SharedHistoryEntry, string>
  snapshots!: Table<Snapshot, string>
  scenarios!: Table<Scenario, string>

  constructor(name = 'costing-manager') {
    super(name)
    this.version(1).stores({
      products: 'id, status, name, updatedAt',
      channels: 'id',
      settings: 'key',
    })
    // Version 2 adds saved templates ("Save as my template"). Version 1 is left
    // untouched, so Dexie upgrades existing users' data by itself.
    this.version(2).stores({
      templates: 'id, name',
    })
    // Version 3 adds the Shared list (supplies and monthly bills used by many products).
    this.version(3).stores({
      sharedExpenses: 'id, kind',
    })
    // Version 4 adds multiple businesses. Items, places you sell and shared expenses get a
    // `businessId` (and an index on it). The upgrade makes ONE business for the data that already
    // exists and files everything under it, so nobody loses or has to redo anything.
    this.version(4)
      .stores({
        businesses: 'id, name, createdAt',
        products: 'id, status, name, updatedAt, businessId',
        channels: 'id, businessId',
        sharedExpenses: 'id, kind, businessId',
      })
      .upgrade(async (tx) => {
        const business: Business = { id: crypto.randomUUID(), name: DEFAULT_BUSINESS_NAME, createdAt: Date.now() }
        const row = (await tx.table('settings').get('app')) as { value?: Record<string, unknown> } | undefined
        const old = row?.value
        if (typeof old?.businessName === 'string' && old.businessName.trim()) business.name = old.businessName.trim()
        if (typeof old?.unitsPerMonth === 'number') business.unitsPerMonth = old.unitsPerMonth
        await tx.table('businesses').add(business)
        for (const table of ['products', 'channels', 'sharedExpenses']) {
          await tx.table(table).toCollection().modify({ businessId: business.id })
        }
        if (old) {
          const { businessName: _name, unitsPerMonth: _units, ...shared } = old
          await tx.table('settings').put({ key: 'app', value: shared })
        }
        await tx.table('settings').put({ key: 'active', value: business.id })
      })
    // Version 5 adds price history (per item and per shared expense) and snapshots.
    // These are brand new tables, so there is nothing to convert.
    this.version(5).stores({
      itemHistory: 'id, productId, businessId, at',
      sharedHistory: 'id, sharedId, businessId, at',
      snapshots: 'id, businessId, createdAt',
    })
    // Version 6 adds saved scenarios (a "what if" from the simulator, saved to use later).
    this.version(6).stores({
      scenarios: 'id, productId, businessId',
    })
  }
}

/** One shared database object for the whole app. */
export const db = new CostingDB()

/**
 * Browsers may delete a site's data when the device is low on storage.
 * Asking for "persistent" storage makes that much less likely. The browser
 * may say no, and that's fine. Backups are still the real safety net.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    return navigator.storage.persist()
  }
  return false
}
