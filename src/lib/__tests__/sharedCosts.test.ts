import { describe, expect, it } from 'vitest'
import { computeCost, type CostLine } from '../../engine'
import type { Product, SharedExpense } from '../../db'
import { billAmountPerUnit, lineFromShared, resolveLine, unlinkLine, withSharedCosts } from '../sharedCosts'

const flour: SharedExpense = {
  id: 'flour',
  businessId: 'b1',
  kind: 'supply',
  name: 'Flour',
  pricePaid: 50000,
  purchaseQty: 10,
  purchaseUnit: 'kg',
}
const rent: SharedExpense = { id: 'rent', businessId: 'b1', kind: 'bill', name: 'Rent', rule: 'spread', amount: 1_000_000 }
const permit: SharedExpense = { id: 'permit', businessId: 'b1', kind: 'bill', name: 'Permit', rule: 'perBatch', amount: 30000 }
const context = { shared: [flour, rent, permit], unitsPerMonth: 400 }

// ₱500 for 10 kg, so ₱50 per kg. This recipe uses 2 kg.
const flourLine: CostLine = {
  id: 'l1',
  name: 'Flour',
  category: '',
  sharedId: 'flour',
  basis: 'perBatch',
  calc: { kind: 'priced', pricePaid: 99900, purchaseQty: 1, purchaseUnit: 'kg', usedQty: 2, usedUnit: 'kg' },
}

describe('resolveLine', () => {
  it('uses the shared supply price, not the one stored on the line', () => {
    const resolved = resolveLine(flourLine, context)
    expect(resolved.calc).toMatchObject({ pricePaid: 50000, purchaseQty: 10, purchaseUnit: 'kg', usedQty: 2 })
    expect(computeCost({ lines: [resolved], yieldUnits: 1 }).totalBatchCost.toNumber()).toBe(10000) // 2 kg x ₱50
  })

  it('follows the shared item when its price changes', () => {
    const pricier = { ...context, shared: [{ ...flour, pricePaid: 100000 } as SharedExpense] }
    expect(computeCost({ lines: [resolveLine(flourLine, pricier)], yieldUnits: 1 }).totalBatchCost.toNumber()).toBe(
      20000,
    )
  })

  it('spreads a monthly bill over the units made in a month', () => {
    const line = lineFromShared(rent, context)
    const resolved = resolveLine(line, context)
    expect(resolved.basis).toBe('perUnit')
    expect(resolved.calc).toEqual({ kind: 'flat', amount: 2500 }) // ₱10,000 / 400 = ₱25 per unit
    // 5 units in the batch: ₱125
    expect(computeCost({ lines: [resolved], yieldUnits: 5 }).totalBatchCost.toNumber()).toBe(12500)
  })

  it('keeps full precision when the month does not divide evenly', () => {
    expect(billAmountPerUnit(rent as Extract<SharedExpense, { kind: 'bill' }>, 300)).toBeCloseTo(3333.3333, 3)
  })

  it('charges a per-batch bill once per batch, however many units it makes', () => {
    const resolved = resolveLine(lineFromShared(permit, context), context)
    expect(resolved.basis).toBe('perBatch')
    expect(computeCost({ lines: [resolved], yieldUnits: 5 }).totalBatchCost.toNumber()).toBe(30000)
  })

  it('counts a spread bill as ₱0 until "units per month" is filled in', () => {
    const resolved = resolveLine(lineFromShared(rent, context), { shared: [rent] })
    expect(resolved.calc).toEqual({ kind: 'flat', amount: 0 })
  })

  it('leaves a normal line alone, and a line whose shared item was deleted', () => {
    const normal: CostLine = { ...flourLine, sharedId: undefined }
    expect(resolveLine(normal, context)).toBe(normal)
    expect(resolveLine(flourLine, { shared: [] })).toBe(flourLine)
  })
})

describe('withSharedCosts and unlinkLine', () => {
  const product: Product = {
    id: 'p',
    businessId: 'b1',
    name: 'Cake',
    costingMethod: 'production',
    status: 'active',
    lines: [flourLine],
    yieldUnits: 1,
    strategy: { type: 'markup', rate: 0.3 },
    createdAt: 0,
    updatedAt: 0,
  }

  it('gives the numbers a resolved copy and never changes the saved product', () => {
    const before = JSON.stringify(product)
    const resolved = withSharedCosts(product, context)
    expect(resolved.lines[0].calc).toMatchObject({ pricePaid: 50000 })
    expect(JSON.stringify(product)).toBe(before)
  })

  it('returns the same product when nothing is linked', () => {
    const plain = { ...product, lines: [{ ...flourLine, sharedId: undefined }] }
    expect(withSharedCosts(plain, context)).toBe(plain)
  })

  it('unlinking keeps the values and drops the link', () => {
    const unlinked = unlinkLine(resolveLine(flourLine, context))
    expect(unlinked.sharedId).toBeUndefined()
    expect(unlinked.calc).toMatchObject({ pricePaid: 50000, purchaseQty: 10 })
  })
})

describe('lineFromShared', () => {
  it('a supply starts in "goes into the product" with nothing used yet', () => {
    const line = lineFromShared(flour, context)
    expect(line).toMatchObject({ group: 'direct', sharedId: 'flour', name: 'Flour' })
    expect(line.calc).toMatchObject({ kind: 'priced', usedQty: 0, usedUnit: 'kg' })
  })

  it('a bill starts in "running the business"', () => {
    expect(lineFromShared(rent, context)).toMatchObject({ group: 'indirect', sharedId: 'rent', name: 'Rent' })
  })
})
