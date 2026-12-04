import { describe, expect, it } from 'vitest'
import type { Product, SavedChannel, SharedExpense } from '../../db'
import { buildItemRecord, buildSnapshotItems, diffLines, withPrevious } from '../history'

const flour: SharedExpense = {
  id: 'flour',
  businessId: 'b',
  kind: 'supply',
  name: 'Flour',
  pricePaid: 50000,
  purchaseQty: 10,
  purchaseUnit: 'kg',
}

const cake = (overrides: Partial<Product> = {}): Product => ({
  id: 'cake',
  businessId: 'b',
  name: 'Cake',
  costingMethod: 'production',
  status: 'active',
  lines: [
    {
      id: 'l-flour',
      name: 'Flour',
      category: 'material',
      basis: 'perBatch',
      sharedId: 'flour',
      calc: { kind: 'priced', pricePaid: 50000, purchaseQty: 10, purchaseUnit: 'kg', usedQty: 1, usedUnit: 'kg' },
    },
    { id: 'l-box', name: 'Box', category: 'packaging', basis: 'perUnit', calc: { kind: 'flat', amount: 1000 } },
  ],
  yieldUnits: 2,
  strategy: { type: 'markup', rate: 0.3 },
  sellingPrice: 20000,
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
})

describe('buildItemRecord', () => {
  it('records cost per unit for the item and each line, using the current shared price', () => {
    // flour ₱50/kg x 1 kg = ₱50 per batch of 2 = 2500 per unit, plus a ₱10 box = 1000 per unit
    const record = buildItemRecord(cake(), { shared: [flour] })
    expect(record?.unitCost).toBe(3500)
    expect(record?.lines['l-flour'].cost).toBe(2500)
    expect(record?.lines['l-box'].cost).toBe(1000)
    expect(record?.sellingPrice).toBe(20000)

    const pricier = buildItemRecord(cake(), { shared: [{ ...flour, pricePaid: 60000 }] })
    expect(pricier?.lines['l-flour'].cost).toBe(3000) // the shared price went up
  })

  it('records nothing for an unfinished item', () => {
    expect(buildItemRecord(cake({ lines: [] }), { shared: [] })).toBeNull()
    expect(buildItemRecord(cake({ yieldUnits: 0 }), { shared: [flour] })).toBeNull()
    const brokenLine = cake().lines.concat({
      id: 'x',
      name: 'Cup',
      category: 'material',
      basis: 'perBatch',
      calc: { kind: 'priced', pricePaid: 100, purchaseQty: 1, purchaseUnit: 'pc', usedQty: 1, usedUnit: 'cup' },
    })
    expect(buildItemRecord(cake({ lines: brokenLine }), { shared: [flour] })).toBeNull()
  })
})

describe('buildSnapshotItems', () => {
  it('includes finished items with profit after fees, and counts unfinished ones', () => {
    const shopee: SavedChannel = { id: 's', businessId: 'b', name: 'Shopee', feeRate: 0.1, fixedFee: 0 }
    const { items, skipped } = buildSnapshotItems(
      [cake({ channelId: 's' }), cake({ id: 'empty', lines: [] })],
      { shared: [flour] },
      [shopee],
    )
    expect(skipped).toBe(1)
    expect(items).toHaveLength(1)
    // price 20000, fees 2000, cost 3500
    expect(items[0]).toMatchObject({ productId: 'cake', unitCost: 3500, sellingPrice: 20000, profit: 14500 })
  })
})

describe('diffLines and withPrevious', () => {
  it('lists lines that were added, removed or changed', () => {
    const older = { a: { name: 'Flour', cost: 2500 }, b: { name: 'Egg', cost: 1000 }, c: { name: 'Box', cost: 500 } }
    const newer = { a: { name: 'Flour', cost: 3000 }, b: { name: 'Egg', cost: 1000 }, d: { name: 'Ribbon', cost: 200 } }
    expect(diffLines(newer, older)).toEqual([
      { id: 'a', name: 'Flour', from: 2500, to: 3000 },
      { id: 'd', name: 'Ribbon', to: 200 },
      { id: 'c', name: 'Box', from: 500 },
    ])
  })

  it('pairs each entry with the next older one (of the same thing)', () => {
    const entries = [
      { at: 3, key: 'a' },
      { at: 2, key: 'b' },
      { at: 1, key: 'a' },
    ]
    const rows = withPrevious(entries, (x, y) => x.key === y.key)
    expect(rows[0].previous?.at).toBe(1)
    expect(rows[1].previous).toBeUndefined()
    expect(rows[2].previous).toBeUndefined()
  })
})
