import type { CostLine } from '../engine'
import { ensureActiveBusiness, getActiveBusinessId } from './businesses'
import { db } from './db'
import { sharedPriceOf } from './history'
import type { SharedBill, SharedExpense, SharedHistoryEntry, SharedSupply } from './types'

/** What the form collects. The id is made here, like every other saved thing. */
export type NewSharedSupply = Omit<SharedSupply, 'id' | 'businessId'>
export type NewSharedBill = Omit<SharedBill, 'id' | 'businessId'>
export type NewSharedExpense = NewSharedSupply | NewSharedBill

function historyEntry(expense: SharedExpense): SharedHistoryEntry {
  return {
    ...sharedPriceOf(expense),
    id: crypto.randomUUID(),
    businessId: expense.businessId,
    sharedId: expense.id,
    at: Date.now(),
    name: expense.name,
    kind: expense.kind,
  }
}

/** The open business's shared expenses: supplies first, then bills, each A to Z. */
export async function listSharedExpenses(): Promise<SharedExpense[]> {
  const all = await db.sharedExpenses.where('businessId').equals(await getActiveBusinessId()).toArray()
  const kindOrder = { supply: 0, bill: 1 }
  return all.sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind] || a.name.localeCompare(b.name))
}

export async function createSharedExpense(input: NewSharedExpense): Promise<SharedExpense> {
  const businessId = (await ensureActiveBusiness()).id
  const created = { ...input, id: crypto.randomUUID(), businessId, name: input.name.trim() } as SharedExpense
  await db.transaction('rw', db.sharedExpenses, db.sharedHistory, async () => {
    await db.sharedExpenses.add(created)
    // the first entry, so the trail starts at the price it was added with
    await db.sharedHistory.add(historyEntry(created))
  })
  return created
}

export async function updateSharedExpense(id: string, input: NewSharedExpense): Promise<void> {
  await db.transaction('rw', db.sharedExpenses, db.sharedHistory, async () => {
    // Keep the business it already belongs to
    const existing = await db.sharedExpenses.get(id)
    if (!existing) throw new Error(`Shared expense ${id} not found`)
    const updated = { ...input, id, businessId: existing.businessId, name: input.name.trim() } as SharedExpense
    await db.sharedExpenses.put(updated)
    // Log it only when the price itself changed (renaming alone is not a price change)
    const before = sharedPriceOf(existing)
    const after = sharedPriceOf(updated)
    if (before.price !== after.price || before.per !== after.per) await db.sharedHistory.add(historyEntry(updated))
  })
}

/**
 * Deleting must not change anybody's numbers. So first every line that used this item is turned
 * into a normal line holding the item's last values (`unlinkLine` does that), then the item goes.
 * It all happens in one transaction: either everything changes or nothing does.
 */
export async function deleteSharedExpense(id: string, unlinkLine: (line: CostLine) => CostLine): Promise<void> {
  await db.transaction('rw', [db.sharedExpenses, db.products, db.templates], async () => {
    const products = await db.products.toArray()
    for (const product of products) {
      if (!product.lines.some((line) => line.sharedId === id)) continue
      const lines = product.lines.map((line) => (line.sharedId === id ? unlinkLine(line) : line))
      await db.products.put({ ...product, lines })
    }
    // Templates keep their copy of the lines, so a template line pointing at a missing item
    // would just use its stored values. Cleaning the link keeps things tidy.
    const templates = await db.templates.toArray()
    for (const template of templates) {
      if (!template.lines.some((line) => line.sharedId === id)) continue
      const lines = template.lines.map((line) => {
        if (line.sharedId !== id) return line
        const { sharedId: _removed, ...rest } = line
        return rest
      })
      await db.templates.put({ ...template, lines })
    }
    await db.sharedExpenses.delete(id)
  })
}
