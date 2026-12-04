import { getActiveBusiness, ensureActiveBusiness } from './businesses'
import { db } from './db'
import type { AppSettings } from './types'

export const DEFAULT_SETTINGS: AppSettings = {
  businessName: '',
  currency: 'PHP',
  defaultStrategy: { type: 'markup', rate: 0.3 },
}

/**
 * The settings the screens use. Shared settings (currency, defaults, backup reminder) are the same
 * for every business. The name and "units per month" come from the business that is open.
 */
export async function getSettings(): Promise<AppSettings> {
  const row = await db.settings.get('app')
  const shared = row?.key === 'app' ? row.value : {}
  const business = await getActiveBusiness()
  return { ...DEFAULT_SETTINGS, ...shared, businessName: business?.name ?? '', unitsPerMonth: business?.unitsPerMonth }
}

/** Saves each setting where it belongs: business values on the open business, the rest shared. */
export async function saveSettings(patch: Partial<AppSettings>): Promise<void> {
  const { businessName, unitsPerMonth, ...shared } = patch
  const business = await ensureActiveBusiness()
  await db.transaction('rw', db.settings, db.businesses, async () => {
    const changes: { name?: string; unitsPerMonth?: number } = {}
    if (businessName !== undefined && businessName.trim()) changes.name = businessName.trim()
    if ('unitsPerMonth' in patch) changes.unitsPerMonth = unitsPerMonth
    if (Object.keys(changes).length > 0) await db.businesses.update(business.id, changes)
    if (Object.keys(shared).length > 0) {
      const row = await db.settings.get('app')
      const current = row?.key === 'app' ? row.value : {}
      await db.settings.put({ key: 'app', value: { ...current, ...shared } })
    }
  })
}
