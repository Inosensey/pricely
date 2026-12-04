import { db, DEFAULT_BUSINESS_NAME } from './db'
import type { Business } from './types'

/**
 * Which business is open right now.
 * Every read and write in the app is "for the open business", so screens never pass an id around.
 * The id is saved in the settings table, so it is remembered after closing the app. Because it is
 * read INSIDE the queries, switching business automatically refreshes every screen (useLiveQuery).
 */
export async function getActiveBusinessId(): Promise<string> {
  const row = await db.settings.get('active')
  if (row?.key === 'active' && (await db.businesses.get(row.value))) return row.value
  // Not set (or the business is gone): fall back to the oldest business
  const first = await db.businesses.orderBy('createdAt').first()
  return first?.id ?? ''
}

export async function getActiveBusiness(): Promise<Business | undefined> {
  const id = await getActiveBusinessId()
  return id ? db.businesses.get(id) : undefined
}

/** Makes sure at least one business exists (a brand new install has none) and returns the open one. */
export async function ensureActiveBusiness(): Promise<Business> {
  // Inside a transaction, only Dexie calls are awaited directly (no helper async functions):
  // browsers close a transaction early if it waits on anything else.
  return db.transaction('rw', db.businesses, db.settings, async () => {
    const row = await db.settings.get('active')
    const open = row?.key === 'active' ? await db.businesses.get(row.value) : undefined
    const current = open ?? (await db.businesses.orderBy('createdAt').first())
    if (current) return current
    const business: Business = { id: crypto.randomUUID(), name: DEFAULT_BUSINESS_NAME, createdAt: Date.now() }
    await db.businesses.add(business)
    await db.settings.put({ key: 'active', value: business.id })
    return business
  })
}

/** A to Z, ignoring capital letters. */
export async function listBusinesses(): Promise<Business[]> {
  const all = await db.businesses.toArray()
  return all.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

/** Adds a business and opens it (a new business starts empty). */
export async function createBusiness(name: string, openIt = true): Promise<Business> {
  const business: Business = {
    id: crypto.randomUUID(),
    name: name.trim() || DEFAULT_BUSINESS_NAME,
    createdAt: Date.now(),
  }
  await db.transaction('rw', db.businesses, db.settings, async () => {
    await db.businesses.add(business)
    if (openIt) await db.settings.put({ key: 'active', value: business.id })
  })
  return business
}

export async function switchBusiness(id: string): Promise<void> {
  if (!(await db.businesses.get(id))) throw new Error(`Business ${id} not found`)
  await db.settings.put({ key: 'active', value: id })
}

export async function renameBusiness(id: string, name: string): Promise<void> {
  const trimmed = name.trim()
  if (!trimmed) return // a business always keeps a name
  const changed = await db.businesses.update(id, { name: trimmed })
  if (changed === 0) throw new Error(`Business ${id} not found`)
}

/** How much is inside a business. Used for the "are you sure?" message before deleting. */
export async function countBusinessData(id: string): Promise<{ items: number; places: number; shared: number }> {
  const [items, places, shared] = await Promise.all([
    db.products.where('businessId').equals(id).count(),
    db.channels.where('businessId').equals(id).count(),
    db.sharedExpenses.where('businessId').equals(id).count(),
  ])
  return { items, places, shared }
}

/**
 * Deletes a business AND everything inside it, in one transaction. The last business can't be deleted.
 * Templates are shared by all businesses, so they stay.
 */
export async function deleteBusiness(id: string): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.businesses,
      db.products,
      db.channels,
      db.sharedExpenses,
      db.itemHistory,
      db.sharedHistory,
      db.snapshots,
      db.scenarios,
      db.settings,
    ],
    async () => {
      if ((await db.businesses.count()) <= 1) throw new Error('You need at least one business.')
      const row = await db.settings.get('active')
      const wasOpen = row?.key === 'active' && row.value === id
      await db.products.where('businessId').equals(id).delete()
      await db.channels.where('businessId').equals(id).delete()
      await db.sharedExpenses.where('businessId').equals(id).delete()
      await db.itemHistory.where('businessId').equals(id).delete()
      await db.sharedHistory.where('businessId').equals(id).delete()
      await db.snapshots.where('businessId').equals(id).delete()
      await db.scenarios.where('businessId').equals(id).delete()
      await db.businesses.delete(id)
      if (wasOpen) {
        const remaining = await db.businesses.toArray()
        remaining.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
        await db.settings.put({ key: 'active', value: remaining[0].id })
      }
    },
  )
}
