import { describe, expect, it } from 'vitest'
import {
  EngineError,
  computeCost,
  KNOWN_UNIT_NAMES,
  convert,
  evaluatePrice,
  needsGramsPerCup,
  formatPeso,
  pesosToCentavos,
  simulate,
  suggestPrice,
  toCentavos,
  type CostLine,
} from '../index'

/* ---------- helpers to keep the tests readable ---------- */

const flat = (
  id: string,
  category: string,
  amount: number,
  basis: CostLine['basis'] = 'perBatch',
): CostLine => ({ id, name: id, category, basis, calc: { kind: 'flat', amount } })

const priced = (
  id: string,
  category: string,
  pricePaid: number,
  purchaseQty: number,
  purchaseUnit: string,
  usedQty: number,
  usedUnit: string,
  extra: Partial<CostLine> = {},
): CostLine => ({
  id,
  name: id,
  category,
  basis: 'perBatch',
  calc: { kind: 'priced', pricePaid, purchaseQty, purchaseUnit, usedQty, usedUnit },
  ...extra,
})

// The bakery example from the doc (all amounts in centavos). Total = ₱305.00
const bakeryLines = (): CostLine[] => [
  priced('flour', 'material', 8000, 1, 'kg', 1, 'kg'),
  priced('sugar', 'material', 4500, 500, 'g', 500, 'g'),
  priced('cocoa', 'material', 12000, 250, 'g', 250, 'g'),
  priced('eggs', 'material', 6000, 6, 'pc', 6, 'pc'),
]

/* ---------- money ---------- */

describe('money', () => {
  it('converts typed pesos to whole centavos', () => {
    expect(pesosToCentavos('142.86')).toBe(14286)
    expect(pesosToCentavos(80)).toBe(8000)
    expect(pesosToCentavos('0.1') + pesosToCentavos('0.2')).toBe(30) // no 0.30000000000000004
  })

  it('rounds half up', () => {
    expect(toCentavos('14285.5')).toBe(14286)
    expect(toCentavos('14285.4')).toBe(14285)
  })

  it('formats pesos for display', () => {
    expect(formatPeso(14286)).toMatch(/142\.86/)
  })
})

/* ---------- units ---------- */

describe('units', () => {
  it('converts inside a family', () => {
    expect(convert(500, 'g', 'kg').toNumber()).toBe(0.5)
    expect(convert(16, 'tbsp', 'cup').toNumber()).toBe(1)
    expect(convert(3, 'tsp', 'tbsp').toNumber()).toBe(1)
  })

  it('accepts identical unknown units (e.g. kwh)', () => {
    expect(convert(1.25, 'kwh', 'kwh').toNumber()).toBe(1.25)
  })

  it('needs grams-per-cup to cross weight and volume', () => {
    expect(() => convert(1, 'cup', 'g')).toThrowError(EngineError)
    expect(convert(1, 'cup', 'g', 120).toNumber()).toBe(120)
    expect(convert(120, 'g', 'cup', 120).toNumber()).toBe(1)
  })

  it('rejects incompatible units', () => {
    expect(() => convert(1, 'pc', 'kg')).toThrowError(EngineError)
  })
})

/* ---------- costing ---------- */

describe('costing', () => {
  it('procurement: ₱1,900 / 250 = ₱7.60 per unit', () => {
    const result = computeCost({
      lines: [
        flat('purchase', 'purchase', 150000),
        flat('shipping', 'shipping', 30000),
        flat('other', 'other', 10000),
      ],
      yieldUnits: 250,
    })
    expect(result.totalBatchCost.toNumber()).toBe(190000)
    expect(result.unitCost.toNumber()).toBe(760)
  })

  it('production: bakery ingredients, 5 cakes', () => {
    const result = computeCost({ lines: bakeryLines(), yieldUnits: 5 })
    expect(result.totalBatchCost.toNumber()).toBe(30500)
    expect(result.unitCost.toNumber()).toBe(6100)
    expect(result.byCategory.material.toNumber()).toBe(30500)
  })

  it('adds waste on top of a line', () => {
    const lines = bakeryLines()
    lines[0] = priced('flour', 'material', 8000, 1, 'kg', 1, 'kg', { wastePercent: 5 })
    const result = computeCost({ lines, yieldUnits: 5 })
    expect(result.lines[0].batchCost.toNumber()).toBe(8400)
  })

  it('converts a cup into grams using grams-per-cup', () => {
    const line = priced('flour', 'material', 8000, 1, 'kg', 1, 'cup')
    if (line.calc.kind === 'priced') line.calc.gramsPerCup = 120
    // 1 cup = 120 g = 0.12 kg x ₱80 = ₱9.60
    expect(computeCost({ lines: [line], yieldUnits: 1 }).unitCost.toNumber()).toBe(960)
  })

  it('converts tbsp into a cup price', () => {
    const line = priced('syrup', 'material', 1000, 1, 'cup', 16, 'tbsp')
    expect(computeCost({ lines: [line], yieldUnits: 1 }).unitCost.toNumber()).toBe(1000)
  })

  it('laundry: utilities, supplies and labor with no special code', () => {
    // 10 loads. Per load: electricity 1.25 kWh at ₱12, water ₱8, detergent ₱6. Labor ₱200 for the batch.
    const result = computeCost({
      lines: [
        { ...priced('electricity', 'utility', 1200, 1, 'kwh', 1.25, 'kwh'), basis: 'perUnit' },
        flat('water', 'utility', 800, 'perUnit'),
        flat('detergent', 'supplies', 600, 'perUnit'),
        flat('labor', 'labor', 20000, 'perBatch'),
      ],
      yieldUnits: 10,
    })
    expect(result.totalBatchCost.toNumber()).toBe(49000)
    expect(result.unitCost.toNumber()).toBe(4900) // ₱49 per load
    expect(result.byCategory.utility.toNumber()).toBe(23000)
  })

  it('per-unit lines scale with yield, per-batch lines do not', () => {
    const result = computeCost({
      lines: [flat('rent', 'other', 5000), flat('box', 'packaging', 300, 'perUnit')],
      yieldUnits: 10,
    })
    expect(result.totalBatchCost.toNumber()).toBe(8000)
    expect(result.unitCost.toNumber()).toBe(800)
  })

  it('does not round the unit cost early', () => {
    const result = computeCost({ lines: [flat('x', 'other', 100000)], yieldUnits: 3 })
    expect(result.unitCost.toNumber()).toBeCloseTo(33333.3333, 3)
    expect(toCentavos(result.unitCost.times(3))).toBe(100000) // rounding early would give 99999
  })

  it('rejects a zero yield and negative amounts', () => {
    expect(() => computeCost({ lines: [], yieldUnits: 0 })).toThrowError(EngineError)
    expect(() => computeCost({ lines: [flat('x', 'other', -1)], yieldUnits: 1 })).toThrowError(EngineError)
  })
})

/* ---------- pricing (the ₱100 examples from the doc) ---------- */

describe('pricing without fees (unit cost ₱100)', () => {
  const cost = 10000

  it('markup 30% -> ₱130.00, profit ₱30', () => {
    const result = suggestPrice(cost, { type: 'markup', rate: 0.3 })
    expect(result.sellingPrice).toBe(13000)
    expect(result.profitPerUnit).toBe(3000)
    expect(result.markup).toBeCloseTo(0.3, 6)
    expect(result.margin).toBeCloseTo(0.2308, 4) // a 30% markup is only a 23% margin
  })

  it('margin 30% -> ₱142.86, profit ₱42.86', () => {
    const result = suggestPrice(cost, { type: 'margin', rate: 0.3 })
    expect(result.sellingPrice).toBe(14286)
    expect(result.profitPerUnit).toBe(4286)
    expect(result.margin).toBeCloseTo(0.3, 3)
  })

  it('fixed profit ₱40 -> ₱140.00', () => {
    const result = suggestPrice(cost, { type: 'fixedProfit', amount: 4000 })
    expect(result.sellingPrice).toBe(14000)
    expect(result.profitPerUnit).toBe(4000)
  })
})

describe('rounding', () => {
  it('rounds the final price, then recomputes the TRUE profit and margin', () => {
    const result = suggestPrice(
      10000,
      { type: 'margin', rate: 0.3 },
      { rounding: { step: 500, direction: 'nearest' } },
    )
    expect(result.sellingPrice).toBe(14500) // ₱142.86 -> ₱145
    expect(result.profitPerUnit).toBe(4500)
    expect(result.margin).toBeCloseTo(0.3103, 4) // not 30% anymore
  })

  it('can always round up so the owner never sells below target', () => {
    const result = suggestPrice(
      10000,
      { type: 'markup', rate: 0.301 },
      { rounding: { step: 100, direction: 'up' } },
    )
    expect(result.sellingPrice).toBe(13100)
  })

  it('can round down', () => {
    const result = suggestPrice(
      10000,
      { type: 'margin', rate: 0.3 },
      { rounding: { step: 500, direction: 'down' } },
    )
    expect(result.sellingPrice).toBe(14000)
  })
})

describe('pricing with marketplace fees (unit cost ₱100, 12% fee)', () => {
  const channel = { name: 'Marketplace', feeRate: 0.12, fixedFee: 0 }

  it('markup keeps the profit at 30% of cost after fees', () => {
    const result = suggestPrice(10000, { type: 'markup', rate: 0.3 }, { channel })
    expect(result.sellingPrice).toBe(14773) // 13000 / 0.88
    expect(result.feesPerUnit).toBe(1773)
    expect(result.profitPerUnit).toBe(3000)
  })

  it('margin 30% still leaves 30% of the price after fees', () => {
    const result = suggestPrice(10000, { type: 'margin', rate: 0.3 }, { channel })
    expect(result.sellingPrice).toBe(17241) // 10000 / (1 - 0.12 - 0.30)
    expect(result.margin).toBeCloseTo(0.3, 3)
  })

  it('handles a flat per-item fee', () => {
    const result = suggestPrice(10000, { type: 'markup', rate: 0 }, { channel: { feeRate: 0, fixedFee: 500 } })
    expect(result.sellingPrice).toBe(10500)
    expect(result.profitPerUnit).toBe(0)
  })

  it('rejects margin + fees of 100% or more', () => {
    expect(() => suggestPrice(10000, { type: 'margin', rate: 0.5 }, { channel: { feeRate: 0.5, fixedFee: 0 } })).toThrowError(
      EngineError,
    )
  })
})

describe('pricing validation and warnings', () => {
  it('rejects a margin of 100%', () => {
    expect(() => suggestPrice(10000, { type: 'margin', rate: 1 })).toThrowError(EngineError)
  })

  it('rejects negative markup and negative cost', () => {
    expect(() => suggestPrice(10000, { type: 'markup', rate: -0.1 })).toThrowError(EngineError)
    expect(() => suggestPrice(-1, { type: 'markup', rate: 0.1 })).toThrowError(EngineError)
  })

  it('"my own price": shows profit and flags a loss', () => {
    const ok = evaluatePrice(10000, 15000)
    expect(ok.profitPerUnit).toBe(5000)
    expect(ok.margin).toBeCloseTo(0.3333, 4)
    expect(ok.warnings).toEqual([])

    const loss = evaluatePrice(10000, 9000, { minPrice: 9500 })
    expect(loss.profitPerUnit).toBe(-1000)
    expect(loss.warnings).toEqual(['LOSS', 'BELOW_MINIMUM'])
  })

  it('flags a price under the owner-set minimum even when profitable', () => {
    const result = evaluatePrice(5000, 8000, { minPrice: 9000 })
    expect(result.warnings).toEqual(['BELOW_MINIMUM'])
  })
})

/* ---------- simulator ---------- */

describe('simulator', () => {
  it('flour +10% raises cost and price, and never touches the saved lines', () => {
    const lines = bakeryLines()
    const result = simulate({
      input: { lines, yieldUnits: 5 },
      strategy: { type: 'markup', rate: 0.3 },
      adjustments: [{ target: { lineId: 'flour' }, percent: 10 }],
    })

    expect(result.current.price.sellingPrice).toBe(7930) // 6100 x 1.3
    expect(result.simulated.cost.unitCost.toNumber()).toBe(6260) // (30500 + 800) / 5
    expect(result.simulated.price.sellingPrice).toBe(8138)
    expect(result.diff.unitCost).toBe(160)
    expect(result.diff.sellingPrice).toBe(208)

    // the original lines are untouched
    expect(lines[0].calc.kind === 'priced' && lines[0].calc.pricePaid).toBe(8000)
  })

  it('can change the profit target at the same time', () => {
    const result = simulate({
      input: { lines: bakeryLines(), yieldUnits: 5 },
      strategy: { type: 'margin', rate: 0.3 },
      adjustments: [],
      simulatedStrategy: { type: 'margin', rate: 0.35 },
    })
    expect(result.simulated.price.sellingPrice).toBeGreaterThan(result.current.price.sellingPrice)
    expect(result.diff.unitCost).toBe(0)
  })

  it('adjusts a whole category', () => {
    const result = simulate({
      input: {
        lines: [flat('water', 'utility', 1000), flat('power', 'utility', 2000), flat('labor', 'labor', 3000)],
        yieldUnits: 1,
      },
      strategy: { type: 'markup', rate: 0 },
      adjustments: [{ target: { category: 'utility' }, percent: 50 }],
    })
    expect(result.simulated.cost.totalBatchCost.toNumber()).toBe(7500) // 1500 + 3000 + 3000
  })
})

describe('unit helpers', () => {
  it('knows which units it can convert', () => {
    expect(KNOWN_UNIT_NAMES).toEqual(expect.arrayContaining(['g', 'kg', 'ml', 'l', 'tsp', 'tbsp', 'cup', 'pc']))
  })

  it('asks for grams-per-cup only when weight and volume are mixed', () => {
    expect(needsGramsPerCup('cup', 'kg')).toBe(true)
    expect(needsGramsPerCup('g', 'tbsp')).toBe(true)
    expect(needsGramsPerCup('g', 'kg')).toBe(false)
    expect(needsGramsPerCup('tbsp', 'cup')).toBe(false)
    expect(needsGramsPerCup('kwh', 'kwh')).toBe(false)
    expect(needsGramsPerCup('pc', 'kg')).toBe(false)
  })
})
