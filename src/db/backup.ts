import { DEFAULT_BUSINESS_NAME, db } from './db'
import { getActiveBusinessId } from './businesses'
import type {
  AppSettings,
  Business,
  ItemHistoryEntry,
  Product,
  ProductTemplate,
  SavedChannel,
  Scenario,
  SharedExpense,
  SharedHistoryEntry,
  Snapshot,
} from './types'

/**
 * Version 1: products, channels, settings.
 * Version 2: adds templates. Version 3: adds the Shared list.
 * Version 4: adds businesses (every item, place and shared expense belongs to one).
 * Version 5: adds price history and snapshots. Version 6: adds saved scenarios.
 * Older files still restore fine: files without businesses get one business made for them.
 */
export const BACKUP_VERSION = 6

export type BackupFile = {
  app: 'costing-manager'
  version: number
  exportedAt: number
  data: {
    businesses: Business[]
    /** Which business was open when the backup was made. */
    activeBusinessId?: string
    products: Product[]
    channels: SavedChannel[]
    templates: ProductTemplate[]
    sharedExpenses: SharedExpense[]
    itemHistory: ItemHistoryEntry[]
    sharedHistory: SharedHistoryEntry[]
    snapshots: Snapshot[]
    scenarios: Scenario[]
    /** Shared settings. Older files may also hold businessName and unitsPerMonth here. */
    settings: Partial<AppSettings> | null
  }
}

/** Everything, from every business, in one file. */
export async function exportBackup(): Promise<BackupFile> {
  const [
    businesses,
    products,
    channels,
    templates,
    sharedExpenses,
    itemHistory,
    sharedHistory,
    snapshots,
    scenarios,
    settingsRow,
    activeBusinessId,
  ] = await Promise.all([
    db.businesses.toArray(),
    db.products.toArray(),
    db.channels.toArray(),
    db.templates.toArray(),
    db.sharedExpenses.toArray(),
    db.itemHistory.toArray(),
    db.sharedHistory.toArray(),
    db.snapshots.toArray(),
    db.scenarios.toArray(),
    db.settings.get('app'),
    getActiveBusinessId(),
  ])
  return {
    app: 'costing-manager',
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    data: {
      businesses,
      activeBusinessId,
      products,
      channels,
      templates,
      sharedExpenses,
      itemHistory,
      sharedHistory,
      snapshots,
      scenarios,
      settings: settingsRow?.key === 'app' ? settingsRow.value : null,
    },
  }
}

const damaged = () => new Error('The backup file is damaged or incomplete.')

/** Checks that a parsed JSON file really is one of our backups. Throws a readable error if not. */
export function parseBackup(raw: unknown): BackupFile {
  const candidate = raw as Partial<BackupFile> | null
  if (!candidate || typeof candidate !== 'object' || candidate.app !== 'costing-manager') {
    throw new Error('This file is not a Pricely backup.')
  }
  if (typeof candidate.version !== 'number' || candidate.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Please update the app first.')
  }
  const backupData = candidate.data as Partial<BackupFile['data']> | undefined
  if (!backupData || !Array.isArray(backupData.products) || !Array.isArray(backupData.channels)) throw damaged()
  for (const product of backupData.products) {
    const isReadable =
      product && typeof product.id === 'string' && typeof product.name === 'string' && Array.isArray(product.lines)
    if (!isReadable) throw new Error('The backup contains a product that cannot be read.')
  }

  // Backups made before version 2 have no templates, and before version 3 no shared list
  const templates = backupData.templates ?? []
  const sharedExpenses = backupData.sharedExpenses ?? []
  if (!Array.isArray(templates) || !Array.isArray(sharedExpenses)) throw damaged()

  // Backups made before version 5 have no history or snapshots
  const rawItemHistory = backupData.itemHistory ?? []
  const rawSharedHistory = backupData.sharedHistory ?? []
  const rawSnapshots = backupData.snapshots ?? []
  const rawScenarios = backupData.scenarios ?? [] // before version 6 there are none
  if (
    !Array.isArray(rawItemHistory) ||
    !Array.isArray(rawSharedHistory) ||
    !Array.isArray(rawSnapshots) ||
    !Array.isArray(rawScenarios)
  ) {
    throw damaged()
  }

  // Backups made before version 4 have no businesses: make one and file everything under it
  let businesses = backupData.businesses
  let { products, channels } = backupData as { products: Product[]; channels: SavedChannel[] }
  let shared = sharedExpenses
  let settings = backupData.settings ?? null
  let activeBusinessId = backupData.activeBusinessId
  if (businesses === undefined) {
    const old = settings ?? {}
    const business: Business = {
      id: crypto.randomUUID(),
      name: old.businessName?.trim() || DEFAULT_BUSINESS_NAME,
      unitsPerMonth: old.unitsPerMonth,
      createdAt: candidate.exportedAt ?? Date.now(),
    }
    businesses = [business]
    activeBusinessId = business.id
    products = products.map((item) => ({ ...item, businessId: business.id }))
    channels = channels.map((item) => ({ ...item, businessId: business.id }))
    shared = shared.map((item) => ({ ...item, businessId: business.id }))
    if (settings) {
      const { businessName: _name, unitsPerMonth: _units, ...rest } = settings
      settings = rest
    }
  }
  if (!Array.isArray(businesses) || businesses.length === 0) throw damaged()
  const ids = new Set(businesses.map((business) => business.id))
  const everyItemHasABusiness = [...products, ...channels, ...shared].every((item) => ids.has(item.businessId))
  if (!everyItemHasABusiness) throw damaged()
  // History and snapshots are a trail, not essential data: one that points at a missing business is dropped
  // instead of rejecting the whole file.
  const itemHistory = rawItemHistory.filter((entry) => ids.has(entry.businessId))
  const sharedHistory = rawSharedHistory.filter((entry) => ids.has(entry.businessId))
  const snapshots = rawSnapshots.filter((entry) => ids.has(entry.businessId))
  const scenarios = rawScenarios.filter((entry) => ids.has(entry.businessId))
  if (!activeBusinessId || !ids.has(activeBusinessId)) activeBusinessId = businesses[0].id

  return {
    ...candidate,
    data: {
      businesses,
      activeBusinessId,
      products,
      channels,
      templates,
      sharedExpenses: shared,
      itemHistory,
      sharedHistory,
      snapshots,
      scenarios,
      settings,
    },
  } as BackupFile
}

/**
 * Replaces EVERYTHING in the app with the backup's contents.
 * It runs as one transaction: either all of it succeeds, or nothing changes.
 * That matters, because a half-finished restore would leave the owner with broken data.
 */
export async function importBackup(
  raw: unknown,
): Promise<{ businesses: number; products: number; channels: number; templates: number; sharedExpenses: number }> {
  const file = parseBackup(raw)
  const tables = [
    db.businesses,
    db.products,
    db.channels,
    db.templates,
    db.sharedExpenses,
    db.itemHistory,
    db.sharedHistory,
    db.snapshots,
    db.scenarios,
    db.settings,
  ]
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map((table) => table.clear()))
    await db.businesses.bulkAdd(file.data.businesses)
    await db.products.bulkAdd(file.data.products)
    await db.channels.bulkAdd(file.data.channels)
    await db.templates.bulkAdd(file.data.templates)
    await db.sharedExpenses.bulkAdd(file.data.sharedExpenses)
    await db.itemHistory.bulkAdd(file.data.itemHistory)
    await db.sharedHistory.bulkAdd(file.data.sharedHistory)
    await db.snapshots.bulkAdd(file.data.snapshots)
    await db.scenarios.bulkAdd(file.data.scenarios)
    if (file.data.settings) await db.settings.put({ key: 'app', value: file.data.settings })
    await db.settings.put({ key: 'active', value: file.data.activeBusinessId! })
  })
  return {
    businesses: file.data.businesses.length,
    products: file.data.products.length,
    channels: file.data.channels.length,
    templates: file.data.templates.length,
    sharedExpenses: file.data.sharedExpenses.length,
  }
}
