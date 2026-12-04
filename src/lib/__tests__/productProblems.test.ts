import { describe, expect, it } from 'vitest'
import type { CostLine } from '../../engine'
import type { Product } from '../../db'
import { getLineProblems, getProductProblems, isProductIncomplete } from '../productProblems'

const flatLine = (id: string, amount: number, name = id): CostLine => ({
  id,
  name,
  category: 'material',
  basis: 'perBatch',
  calc: { kind: 'flat', amount },
})

const pricedLine = (overrides: Partial<Extract<CostLine['calc'], { kind: 'priced' }>> = {}): CostLine => ({
  id: 'flour',
  name: 'Flour',
  category: 'material',
  basis: 'perBatch',
  calc: {
    kind: 'priced',
    pricePaid: 8000,
    purchaseQty: 1,
    purchaseUnit: 'kg',
    usedQty: 1,
    usedUnit: 'kg',
    ...overrides,
  },
})

const completeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'cake',
  businessId: 'b1',
  name: 'Chocolate Cake',
  costingMethod: 'production',
  status: 'active',
  yieldUnits: 5,
  lines: [pricedLine(), flatLine('labor', 20000, 'Labor')],
  strategy: { type: 'margin', rate: 0.3 },
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
})

const codesOf = (product: Product) => getProductProblems(product).map((problem) => problem.code)

describe('getProductProblems', () => {
  it('returns nothing for a complete product', () => {
    expect(getProductProblems(completeProduct())).toEqual([])
    expect(isProductIncomplete(completeProduct())).toBe(false)
  })

  it('asks for a name, and treats spaces only as empty', () => {
    expect(codesOf(completeProduct({ name: '' }))).toEqual(['MISSING_NAME'])
    expect(codesOf(completeProduct({ name: '   ' }))).toEqual(['MISSING_NAME'])
  })

  it('asks for a yield above zero, pointing to the Details step', () => {
    const [problem] = getProductProblems(completeProduct({ yieldUnits: 0 }))
    expect(problem.code).toBe('INVALID_YIELD')
    expect(problem.step).toBe('details')
  })

  it('asks for at least one cost line', () => {
    expect(codesOf(completeProduct({ lines: [] }))).toEqual(['NO_COST_LINES'])
  })

  it('flags a flat line with no amount, and says which line', () => {
    const product = completeProduct({ lines: [flatLine('water', 0, 'Water')] })
    const [problem] = getProductProblems(product)
    expect(problem.code).toBe('LINE_NEEDS_AMOUNT')
    expect(problem.lineId).toBe('water')
    expect(problem.step).toBe('costs')
    expect(problem.message).toContain('Water')
  })

  it('flags a line with no name', () => {
    expect(codesOf(completeProduct({ lines: [flatLine('x', 500, '')] }))).toEqual(['LINE_NEEDS_NAME'])
  })

  it('flags a priced line missing price, bought quantity or used quantity', () => {
    expect(getLineProblems(pricedLine({ pricePaid: 0 })).map((problem) => problem.code)).toEqual(['LINE_NEEDS_AMOUNT'])
    expect(getLineProblems(pricedLine({ purchaseQty: 0 })).map((problem) => problem.code)).toEqual([
      'LINE_NEEDS_QUANTITY',
    ])
    expect(getLineProblems(pricedLine({ usedQty: 0 })).map((problem) => problem.code)).toEqual(['LINE_NEEDS_QUANTITY'])
  })

  it('flags a missing unit', () => {
    expect(getLineProblems(pricedLine({ usedUnit: '' })).map((problem) => problem.code)).toEqual(['LINE_NEEDS_UNIT'])
  })

  it('asks for grams-per-cup only when weight and volume are mixed', () => {
    const cupsOfFlour = pricedLine({ usedUnit: 'cup' })
    expect(getLineProblems(cupsOfFlour).map((problem) => problem.code)).toEqual(['LINE_NEEDS_GRAMS_PER_CUP'])

    const withDensity = pricedLine({ usedUnit: 'cup', gramsPerCup: 120 })
    expect(getLineProblems(withDensity)).toEqual([])
  })

  it('flags units that can never be converted', () => {
    expect(getLineProblems(pricedLine({ usedUnit: 'pc' })).map((problem) => problem.code)).toEqual([
      'LINE_UNITS_CANNOT_CONVERT',
    ])
  })

  it('accepts custom units when both sides match (e.g. kwh)', () => {
    const electricity = pricedLine({ purchaseUnit: 'kwh', usedUnit: 'kwh', pricePaid: 1200, usedQty: 1.25 })
    expect(getLineProblems(electricity)).toEqual([])
  })

  it('flags a pricing strategy the engine would reject', () => {
    const [problem] = getProductProblems(completeProduct({ strategy: { type: 'margin', rate: 1 } }))
    expect(problem.code).toBe('PRICING_INVALID')
    expect(problem.step).toBe('pricing')
  })

  it('is worked out fresh: fixing the data makes the problem disappear', () => {
    const unfinished = completeProduct({ name: '', lines: [flatLine('water', 0, 'Water')] })
    expect(isProductIncomplete(unfinished)).toBe(true)

    const finished = { ...unfinished, name: 'Wash', lines: [flatLine('water', 800, 'Water')] }
    expect(isProductIncomplete(finished)).toBe(false)
  })
})
