import { describe, expect, it } from 'vitest'
import type { ItemHistoryEntry, Product, SavedChannel, SharedExpense, SharedHistoryEntry } from '../../db'
import { buildDashboardItems, buildRecentChanges, needsAttention, sortForDashboard } from '../dashboard'

const flour: SharedExpense = {
  id: 'flour',
  businessId: 'b',
  kind: 'supply',
  name: 'Flour',
  pricePaid: 50000,
  purchaseQty: 10,
  purchaseUnit: 'kg',
}
const context = { shared: [flour] }

// cost per unit: flour ₱50 per batch of 2 = ₱25, box ₱10 = ₱35
const item = (id: string, overrides: Partial<Product> = {}): Product => ({
  id,
  businessId: 'b',
  name: id,
  costingMethod: 'production',
  status: 'active',
  lines: [
    {
      id: `f-${id}`,
      name: 'Flour',
      category: 'material',
      basis: 'perBatch',
      sharedId: 'flour',
      calc: { kind: 'priced', pricePaid: 50000, purchaseQty: 10, purchaseUnit: 'kg', usedQty: 1, usedUnit: 'kg' },
    },
    { id: `b-${id}`, name: 'Box', category: 'packaging', basis: 'perUnit', calc: { kind: 'flat', amount: 1000 } },
  ],
  yieldUnits: 2,
  strategy: { type: 'markup', rate: 0.3 },
  sellingPrice: 5000,
  createdAt: 1,
  updatedAt: 1,
  ...overrides,
})

describe('buildDashboardItems', () => {
  it('works out profit and margin at the price the owner actually charges, after fees', () => {
    const shopee: SavedChannel = { id: 's', businessId: 'b', name: 'Shopee', feeRate: 0.1, fixedFee: 0 }
    const [result] = buildDashboardItems([item('cake', { sellingPrice: 5000, channelId: 's' })], context, [shopee])
    // price 5000, fees 500, cost 3500
    expect(result).toMatchObject({ unitCost: 3500, sellingPrice: 5000, profit: 1000, attention: [] })
    expect(result.margin).toBeCloseTo(0.2)
  })

  it('flags losing money, a price below the lowest accepted one, no price, and unfinished items', () => {
    const items = buildDashboardItems(
      [
        item('loss', { sellingPrice: 3000 }),
        item('low', { sellingPrice: 5000, minPrice: 6000 }),
        item('noprice', { sellingPrice: undefined }),
        item('empty', { lines: [] }),
        item('fine', { sellingPrice: 8000 }),
      ],
      context,
      [],
    )
    const byId = Object.fromEntries(items.map((entry) => [entry.id, entry.attention]))
    expect(byId).toEqual({
      loss: ['loss'],
      low: ['belowMinimum'],
      noprice: ['noPrice'],
      empty: ['unfinished'],
      fine: [],
    })
    expect(needsAttention(items).map((entry) => entry.id)).toEqual(['loss', 'low', 'noprice', 'empty'])
  })

  it('uses the shared expense’s current price', () => {
    const pricier = { shared: [{ ...flour, pricePaid: 60000 }] }
    expect(buildDashboardItems([item('cake')], pricier, [])[0].unitCost).toBe(4000)
  })
})

describe('sortForDashboard', () => {
  it('puts the thinnest margin first, then unpriced items, then unfinished ones', () => {
    const items = buildDashboardItems(
      [
        item('unfinished', { lines: [] }),
        item('rich', { sellingPrice: 9000 }),
        item('noprice', { sellingPrice: undefined }),
        item('thin', { sellingPrice: 3600 }),
        item('loss', { sellingPrice: 3000 }),
      ],
      context,
      [],
    )
    expect(sortForDashboard(items).map((entry) => entry.id)).toEqual(['loss', 'thin', 'rich', 'noprice', 'unfinished'])
  })
})

describe('buildRecentChanges', () => {
  const entry = (
    id: string,
    productId: string,
    at: number,
    sellingPrice: number,
    unitCost: number,
  ): ItemHistoryEntry => ({
    id,
    businessId: 'b',
    productId,
    at,
    sellingPrice,
    unitCost,
    lines: {},
  })
  const sharedEntry = (id: string, at: number, price: number): SharedHistoryEntry => ({
    id,
    businessId: 'b',
    sharedId: 'flour',
    at,
    name: 'Flour',
    kind: 'supply',
    price,
    per: 'kg',
  })

  it('lists real changes newest first, skips first entries and unchanged ones, and merges shared changes', () => {
    const changes = buildRecentChanges(
      [
        entry('e4', 'cake', 40, 5000, 4000), // cost went up again
        entry('e3', 'cake', 30, 5000, 3500), // same as before: no change
        entry('e2', 'cake', 20, 5000, 3500), // price went up
        entry('e1', 'cake', 10, 4000, 3500), // first entry: a starting point
        entry('x1', 'gone', 35, 1, 1), // an item that no longer exists
      ],
      [sharedEntry('s2', 25, 6000), sharedEntry('s1', 5, 5000)],
      [item('cake')],
      10,
    )
    expect(changes.map((change) => [change.kind, change.at])).toEqual([
      ['item', 40],
      ['shared', 25],
      ['item', 20],
    ])
    expect(changes[0]).toMatchObject({ cost: { from: 3500, to: 4000 }, price: undefined })
    expect(changes[2]).toMatchObject({ price: { from: 4000, to: 5000 }, cost: undefined })
  })

  it('respects the limit', () => {
    const many = [3, 2, 1].map((n) => sharedEntry(`s${n}`, n * 10, n * 1000))
    expect(buildRecentChanges([], many, [], 1)).toHaveLength(1)
  })
})
