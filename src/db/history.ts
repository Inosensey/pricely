import { getActiveBusinessId } from './businesses'
import { db } from './db'
import type { ItemHistoryEntry, SharedExpense, SharedHistoryEntry, Snapshot, SnapshotItem } from './types'

/* ---------- item history ---------- */

export type ItemRecord = Pick<ItemHistoryEntry, 'productId' | 'sellingPrice' | 'unitCost' | 'lines'>

/** True when nothing a person would care about changed (name changes alone don't count). */
export function sameItemRecord(a: ItemRecord, b: ItemRecord): boolean {
  if (a.sellingPrice !== b.sellingPrice || a.unitCost !== b.unitCost) return false
  const aIds = Object.keys(a.lines)
  if (aIds.length !== Object.keys(b.lines).length) return false
  return aIds.every((id) => b.lines[id] !== undefined && b.lines[id].cost === a.lines[id].cost)
}

/**
 * Adds an entry unless it is identical to the item's latest one. Returns true when one was added.
 * Every change makes its own entry, even on the same day: it is a trail, not a daily summary.
 */
export async function addItemHistoryIfChanged(businessId: string, record: ItemRecord): Promise<boolean> {
  return db.transaction('rw', db.itemHistory, async () => {
    const earlier = await db.itemHistory.where('productId').equals(record.productId).sortBy('at')
    const latest = earlier[earlier.length - 1]
    if (latest && sameItemRecord(latest, record)) return false
    // strictly after the previous entry, so two quick entries always keep their order
    const at = Math.max(Date.now(), (latest?.at ?? 0) + 1)
    await db.itemHistory.add({ ...record, id: crypto.randomUUID(), businessId, at })
    return true
  })
}

/** One item's entries, newest first. */
export async function listItemHistory(productId: string): Promise<ItemHistoryEntry[]> {
  const entries = await db.itemHistory.where('productId').equals(productId).sortBy('at')
  return entries.reverse()
}

/** Every item history entry of the open business, newest first. Used for "latest changes". */
export async function listBusinessItemHistory(): Promise<ItemHistoryEntry[]> {
  const entries = await db.itemHistory
    .where('businessId')
    .equals(await getActiveBusinessId())
    .sortBy('at')
  return entries.reverse()
}

export const deleteItemHistoryEntry = (id: string) => db.itemHistory.delete(id)

/* ---------- shared expense history ---------- */

/** The number that matters for a shared expense, and what it is "per". */
export function sharedPriceOf(expense: SharedExpense): { price: number; per: string } {
  if (expense.kind === 'supply') {
    const perUnit = expense.purchaseQty > 0 ? expense.pricePaid / expense.purchaseQty : expense.pricePaid
    return { price: Math.round(perUnit * 100) / 100, per: expense.purchaseUnit }
  }
  return { price: expense.amount, per: expense.rule === 'spread' ? 'month' : 'batch' }
}

/** The open business's expense price changes, newest first. */
export async function listSharedHistory(): Promise<SharedHistoryEntry[]> {
  const entries = await db.sharedHistory
    .where('businessId')
    .equals(await getActiveBusinessId())
    .sortBy('at')
  return entries.reverse()
}

/* ---------- snapshots ---------- */

export async function createSnapshot(name: string, items: SnapshotItem[]): Promise<Snapshot> {
  const businessId = await getActiveBusinessId()
  const snapshot: Snapshot = {
    id: crypto.randomUUID(),
    businessId,
    name: name.trim() || new Date().toLocaleDateString(),
    createdAt: Date.now(),
    items,
  }
  await db.snapshots.add(snapshot)
  return snapshot
}

/** The open business's snapshots, newest first. */
export async function listSnapshots(): Promise<Snapshot[]> {
  const all = await db.snapshots
    .where('businessId')
    .equals(await getActiveBusinessId())
    .sortBy('createdAt')
  return all.reverse()
}

export const getSnapshot = (id: string) => db.snapshots.get(id)
export const deleteSnapshot = (id: string) => db.snapshots.delete(id)
