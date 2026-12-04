import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addItemHistoryIfChanged,
  createBusiness,
  createProduct,
  createSharedExpense,
  createSnapshot,
  db,
  deleteBusiness,
  deleteProduct,
  ensureActiveBusiness,
  exportBackup,
  getActiveBusiness,
  importBackup,
  listItemHistory,
  listSharedHistory,
  listSnapshots,
  switchBusiness,
  updateSharedExpense,
  type ItemRecord,
} from '../index'

beforeEach(async () => {
  await Promise.all(
    [
      db.businesses,
      db.products,
      db.channels,
      db.settings,
      db.templates,
      db.sharedExpenses,
      db.itemHistory,
      db.sharedHistory,
      db.snapshots,
    ].map((table) => table.clear()),
  )
})

const record = (price: number | undefined, flour: number): ItemRecord => ({
  productId: 'p1',
  sellingPrice: price,
  unitCost: flour + 10,
  lines: { flour: { name: 'Flour', cost: flour }, egg: { name: 'Egg', cost: 10 } },
})

describe('item history', () => {
  it('adds an entry only when something changed, and every change gets its own entry', async () => {
    const { id } = await ensureActiveBusiness()
    expect(await addItemHistoryIfChanged(id, record(5000, 20))).toBe(true)
    expect(await addItemHistoryIfChanged(id, record(5000, 20))).toBe(false) // nothing changed
    expect(await addItemHistoryIfChanged(id, record(6000, 20))).toBe(true) // price changed
    expect(await addItemHistoryIfChanged(id, record(5000, 20))).toBe(true) // back again: still a new entry
    expect(await addItemHistoryIfChanged(id, record(5000, 25))).toBe(true) // only a cost changed
    const entries = await listItemHistory('p1')
    expect(entries).toHaveLength(4)
    expect(entries.map((entry) => entry.sellingPrice)).toEqual([5000, 5000, 6000, 5000]) // newest first
    expect(entries[0].lines.flour.cost).toBe(25)
  })

  it('removes an item’s history when the item is deleted for good', async () => {
    const business = await ensureActiveBusiness()
    const item = await createProduct({
      name: 'Cake',
      costingMethod: 'production',
      lines: [],
      yieldUnits: 1,
      strategy: { type: 'markup', rate: 0.3 },
    })
    await addItemHistoryIfChanged(business.id, { ...record(100, 1), productId: item.id })
    await deleteProduct(item.id)
    expect(await listItemHistory(item.id)).toEqual([])
  })
})

describe('shared expense history', () => {
  const flour = { kind: 'supply', name: 'Flour', pricePaid: 50000, purchaseQty: 10, purchaseUnit: 'kg' } as const

  it('starts at the price it was added with, and logs each price change', async () => {
    const created = await createSharedExpense(flour)
    await new Promise((resolve) => setTimeout(resolve, 5))
    await updateSharedExpense(created.id, { ...flour, pricePaid: 60000 })
    const entries = await listSharedHistory()
    expect(entries.map((entry) => [entry.price, entry.per])).toEqual([
      [6000, 'kg'],
      [5000, 'kg'],
    ])
  })

  it('does not log a rename or a save with the same price', async () => {
    const created = await createSharedExpense(flour)
    await updateSharedExpense(created.id, { ...flour, name: 'Bread flour' })
    await updateSharedExpense(created.id, { ...flour, name: 'Bread flour' })
    expect(await listSharedHistory()).toHaveLength(1)
  })

  it('logs a change in how much you buy, since the price per unit changes', async () => {
    const created = await createSharedExpense(flour)
    await new Promise((resolve) => setTimeout(resolve, 5))
    await updateSharedExpense(created.id, { ...flour, purchaseQty: 20 }) // same ₱500, but for 20 kg
    expect((await listSharedHistory())[0].price).toBe(2500)
  })

  it('labels bills by month or batch and keeps each business’s log apart', async () => {
    await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'spread', amount: 1_000_000 })
    const first = await getActiveBusiness()
    await createBusiness('Laundry')
    expect(await listSharedHistory()).toEqual([])
    await switchBusiness(first!.id)
    expect((await listSharedHistory())[0]).toMatchObject({ per: 'month', price: 1_000_000, name: 'Rent' })
  })
})

describe('snapshots', () => {
  it('saves a named snapshot per business, newest first', async () => {
    await createSnapshot('Before price hike', [
      { productId: 'p1', name: 'Cake', unitCost: 100, sellingPrice: 150, profit: 50 },
    ])
    await createSnapshot('  ', [])
    const list = await listSnapshots()
    expect(list).toHaveLength(2)
    expect(list[1].name).toBe('Before price hike')
    expect(list[0].name).not.toBe('') // a blank name becomes the date
    await createBusiness('Laundry')
    expect(await listSnapshots()).toEqual([])
  })
})

describe('deleting a business and backups', () => {
  it('deleting a business removes its history and snapshots', async () => {
    const bakery = await ensureActiveBusiness()
    const laundry = await createBusiness('Laundry')
    await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'spread', amount: 5 })
    await createSnapshot('x', [])
    await addItemHistoryIfChanged(laundry.id, record(1, 1))
    await deleteBusiness(laundry.id)
    expect(await db.sharedHistory.count()).toBe(0)
    expect(await db.snapshots.count()).toBe(0)
    expect(await db.itemHistory.count()).toBe(0)
    expect((await getActiveBusiness())?.id).toBe(bakery.id)
  })

  it('round-trips history and snapshots through a backup, and still restores a version 4 file', async () => {
    const business = await ensureActiveBusiness()
    await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'perBatch', amount: 5 })
    await createSnapshot('Snap', [])
    await addItemHistoryIfChanged(business.id, record(100, 5))
    const backup = JSON.parse(JSON.stringify(await exportBackup()))
    expect(backup.version).toBe(5)

    await importBackup(backup)
    expect(await db.itemHistory.count()).toBe(1)
    expect(await db.sharedHistory.count()).toBe(1)
    expect(await db.snapshots.count()).toBe(1)

    const { itemHistory: _a, sharedHistory: _b, snapshots: _c, ...oldData } = backup.data
    await importBackup({ ...backup, version: 4, data: oldData })
    expect(await db.itemHistory.count()).toBe(0)
    expect(await db.snapshots.count()).toBe(0)
  })

  it('drops history that points at a missing business instead of rejecting the backup', async () => {
    const business = await ensureActiveBusiness()
    await addItemHistoryIfChanged(business.id, record(100, 5))
    const backup = JSON.parse(JSON.stringify(await exportBackup()))
    backup.data.itemHistory.push({ ...backup.data.itemHistory[0], id: 'orphan', businessId: 'gone' })
    await importBackup(backup)
    expect(await db.itemHistory.count()).toBe(1)
  })
})
