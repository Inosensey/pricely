import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  createProduct,
  createSharedExpense,
  db,
  deleteSharedExpense,
  exportBackup,
  getSettings,
  importBackup,
  listProducts,
  listSharedExpenses,
  saveSettings,
  updateSharedExpense,
  type NewProduct,
} from '../index'
import { unlinkLine } from '../../lib/sharedCosts'

beforeEach(async () => {
  await Promise.all([
    db.products.clear(),
    db.channels.clear(),
    db.settings.clear(),
    db.templates.clear(),
    db.sharedExpenses.clear(),
  ])
})

const linkedProduct = (sharedId: string): NewProduct => ({
  name: 'Cake',
  costingMethod: 'production',
  yieldUnits: 1,
  strategy: { type: 'markup', rate: 0.3 },
  lines: [
    { id: 'l1', name: 'Rent', category: '', sharedId, basis: 'perBatch', calc: { kind: 'flat', amount: 123 } },
    { id: 'l2', name: 'Other', category: '', basis: 'perBatch', calc: { kind: 'flat', amount: 5 } },
  ],
})

describe('shared expenses', () => {
  it('creates, lists (supplies first, A to Z) and updates', async () => {
    await createSharedExpense({ kind: 'bill', name: ' Rent ', rule: 'spread', amount: 1_000_000 })
    const flour = await createSharedExpense({
      kind: 'supply',
      name: 'Flour',
      pricePaid: 50000,
      purchaseQty: 10,
      purchaseUnit: 'kg',
    })
    expect((await listSharedExpenses()).map((item) => item.name)).toEqual(['Flour', 'Rent'])

    await updateSharedExpense(flour.id, {
      kind: 'supply',
      name: 'Flour',
      pricePaid: 60000,
      purchaseQty: 10,
      purchaseUnit: 'kg',
    })
    const updated = (await listSharedExpenses()).find((item) => item.id === flour.id)
    expect(updated).toMatchObject({ pricePaid: 60000 })
  })

  it('stores units per month with the other settings', async () => {
    await saveSettings({ unitsPerMonth: 400 })
    expect((await getSettings()).unitsPerMonth).toBe(400)
  })

  it('deleting one unlinks the products that used it, so their numbers stay the same', async () => {
    const rent = await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'perBatch', amount: 5000 })
    await createProduct(linkedProduct(rent.id))

    // the unlink step is given the item's last values, as the screen does
    await deleteSharedExpense(rent.id, (line) => unlinkLine({ ...line, calc: { kind: 'flat', amount: 5000 } }))

    expect(await listSharedExpenses()).toHaveLength(0)
    const [product] = await listProducts()
    expect(product.lines[0].sharedId).toBeUndefined()
    expect(product.lines[0].calc).toEqual({ kind: 'flat', amount: 5000 })
    expect(product.lines[1].calc).toEqual({ kind: 'flat', amount: 5 }) // untouched
  })

  it('is part of a backup and comes back on restore', async () => {
    await createSharedExpense({ kind: 'bill', name: 'Rent', rule: 'spread', amount: 1_000_000 })
    const file = await exportBackup()
    expect(file.data.sharedExpenses).toHaveLength(1)

    await db.sharedExpenses.clear()
    const result = await importBackup(JSON.parse(JSON.stringify(file)))
    expect(result.sharedExpenses).toBe(1)
    expect(await listSharedExpenses()).toHaveLength(1)
  })

  it('an older backup with no shared list still restores', async () => {
    const file = await exportBackup()
    const { sharedExpenses: _gone, ...olderData } = file.data
    const result = await importBackup({ ...file, version: 2, data: olderData })
    expect(result.sharedExpenses).toBe(0)
  })
})
