import { db } from './db'
import type { AppSettings, Product, ProductTemplate, SavedChannel, SharedExpense } from './types'

/**
 * Version 1: products, channels, settings.
 * Version 2: adds templates. Version 3: adds the Shared list.
 * Older files still restore fine (the missing parts are simply empty).
 */
export const BACKUP_VERSION = 3

export type BackupFile = {
  app: 'costing-manager'
  version: number
  exportedAt: number
  data: {
    products: Product[]
    channels: SavedChannel[]
    templates: ProductTemplate[]
    sharedExpenses: SharedExpense[]
    settings: AppSettings | null
  }
}

export async function exportBackup(): Promise<BackupFile> {
  const [products, channels, templates, sharedExpenses, settingsRow] = await Promise.all([
    db.products.toArray(),
    db.channels.toArray(),
    db.templates.toArray(),
    db.sharedExpenses.toArray(),
    db.settings.get('app'),
  ])
  return {
    app: 'costing-manager',
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    data: { products, channels, templates, sharedExpenses, settings: settingsRow?.value ?? null },
  }
}

/** Checks that a parsed JSON file really is one of our backups. Throws a readable error if not. */
export function parseBackup(raw: unknown): BackupFile {
  const candidate = raw as Partial<BackupFile> | null
  if (!candidate || typeof candidate !== 'object' || candidate.app !== 'costing-manager') {
    throw new Error('This file is not a Pricely backup.')
  }
  if (typeof candidate.version !== 'number' || candidate.version > BACKUP_VERSION) {
    throw new Error('This backup was made by a newer version of the app. Please update the app first.')
  }
  const backupData = candidate.data
  if (!backupData || !Array.isArray(backupData.products) || !Array.isArray(backupData.channels)) {
    throw new Error('The backup file is damaged or incomplete.')
  }
  for (const product of backupData.products) {
    const isReadable =
      product && typeof product.id === 'string' && typeof product.name === 'string' && Array.isArray(product.lines)
    if (!isReadable) {
      throw new Error('The backup contains a product that cannot be read.')
    }
  }

  // Backups made before version 2 have no templates at all
  const templates = backupData.templates ?? []
  if (!Array.isArray(templates)) {
    throw new Error('The backup file is damaged or incomplete.')
  }

  // Backups made before version 3 have no shared list
  const sharedExpenses = backupData.sharedExpenses ?? []
  if (!Array.isArray(sharedExpenses)) {
    throw new Error('The backup file is damaged or incomplete.')
  }

  return { ...candidate, data: { ...backupData, templates, sharedExpenses } } as BackupFile
}

/**
 * Replaces EVERYTHING in the app with the backup's contents.
 * It runs as one transaction: either all of it succeeds, or nothing changes.
 * That matters, because a half-finished restore would leave the owner with broken data.
 */
export async function importBackup(
  raw: unknown,
): Promise<{ products: number; channels: number; templates: number; sharedExpenses: number }> {
  const file = parseBackup(raw)
  await db.transaction('rw', [db.products, db.channels, db.templates, db.sharedExpenses, db.settings], async () => {
    await db.products.clear()
    await db.channels.clear()
    await db.templates.clear()
    await db.sharedExpenses.clear()
    await db.settings.clear()
    await db.products.bulkAdd(file.data.products)
    await db.channels.bulkAdd(file.data.channels)
    await db.templates.bulkAdd(file.data.templates)
    await db.sharedExpenses.bulkAdd(file.data.sharedExpenses)
    if (file.data.settings) await db.settings.put({ key: 'app', value: file.data.settings })
  })
  return {
    products: file.data.products.length,
    channels: file.data.channels.length,
    templates: file.data.templates.length,
    sharedExpenses: file.data.sharedExpenses.length,
  }
}
