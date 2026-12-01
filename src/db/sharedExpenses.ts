import type { CostLine } from '../engine'
import { db } from './db'
import type { SharedBill, SharedExpense, SharedSupply } from './types'

/** What the form collects. The id is made here, like every other saved thing. */
export type NewSharedSupply = Omit<SharedSupply, 'id'>
export type NewSharedBill = Omit<SharedBill, 'id'>
export type NewSharedExpense = NewSharedSupply | NewSharedBill

/** Supplies first, then bills, each A to Z. */
export async function listSharedExpenses(): Promise<SharedExpense[]> {
  const all = await db.sharedExpenses.toArray()
  const kindOrder = { supply: 0, bill: 1 }
  return all.sort((a, b) => kindOrder[a.kind] - kindOrder[b.kind] || a.name.localeCompare(b.name))
}

export async function createSharedExpense(input: NewSharedExpense): Promise<SharedExpense> {
  const created = { ...input, id: crypto.randomUUID(), name: input.name.trim() } as SharedExpense
  await db.sharedExpenses.add(created)
  return created
}

export async function updateSharedExpense(id: string, input: NewSharedExpense): Promise<void> {
  await db.sharedExpenses.put({ ...input, id, name: input.name.trim() } as SharedExpense)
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
