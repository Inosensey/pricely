import { describe, expect, it } from 'vitest'
import { computeCost, type CostLine } from '../../engine'
import type { Product } from '../../db'
import { PRESETS, copyLinesWithNewIds, linesFromPreset, type Preset } from '../presets'
import { getProductProblems } from '../productProblems'
import { computeCostSkippingBrokenLines } from '../liveCost'

const presetNamed = (id: string): Preset => {
  const preset = PRESETS.find((candidate) => candidate.id === id)
  if (!preset) throw new Error(`No preset "${id}"`)
  return preset
}

const productFromLines = (lines: CostLine[], overrides: Partial<Product> = {}): Product => ({
  id: 'p',
  businessId: 'b1',
  name: 'Test product',
  costingMethod: 'production',
  status: 'active',
  yieldUnits: 1,
  lines,
  strategy: { type: 'markup', rate: 0.3 },
  createdAt: 0,
  updatedAt: 0,
  ...overrides,
})

/** Pretend the owner typed an amount into every starter line. */
function fillInAmounts(lines: CostLine[]): CostLine[] {
  return lines.map((line) =>
    line.calc.kind === 'flat'
      ? { ...line, calc: { ...line.calc, amount: 1000 } }
      : { ...line, calc: { ...line.calc, pricePaid: 1200, usedQty: 1 } },
  )
}

describe('presets', () => {
  it('has a Blank option next to the business presets', () => {
    expect(PRESETS.map((preset) => preset.id)).toEqual(['food', 'laundry', 'reseller', 'blank'])
    expect(presetNamed('blank').lines).toEqual([])
  })

  it('gives every instance of a preset its own line ids', () => {
    const first = linesFromPreset(presetNamed('food').lines)
    const second = linesFromPreset(presetNamed('food').lines)
    const allIds = [...first, ...second].map((line) => line.id)
    expect(new Set(allIds).size).toBe(allIds.length)
  })

  it('never modifies the preset itself when a product edits its lines', () => {
    const lines = linesFromPreset(presetNamed('reseller').lines)
    if (lines[0].calc.kind === 'flat') lines[0].calc.amount = 999
    const untouched = presetNamed('reseller').lines[0]
    expect(untouched.calc.kind === 'flat' && untouched.calc.amount).toBe(0)
  })

  it.each(['food', 'laundry', 'reseller'])(
    '%s: starts incomplete, and is complete once amounts are filled in',
    (id) => {
      const preset = presetNamed(id)
      const starter = productFromLines(linesFromPreset(preset.lines), { name: '' })
      const starterCodes = getProductProblems(starter).map((problem) => problem.code)
      expect(starterCodes).toContain('MISSING_NAME')
      expect(starterCodes).toContain('LINE_NEEDS_AMOUNT')

      const filled = productFromLines(fillInAmounts(starter.lines))
      expect(getProductProblems(filled)).toEqual([])
      expect(computeCost({ lines: filled.lines, yieldUnits: 1 }).unitCost.toNumber()).toBeGreaterThan(0)
    },
  )

  it('laundry: a per-load cost adds up from per-unit lines', () => {
    // direct: water 10, electricity (₱12 per kWh x 1 kWh) 12, detergent 10, softener 10, labor 10 -> 52
    // running the business: machine upkeep 10, rent 10 -> 72 per load, in pesos
    const lines = fillInAmounts(linesFromPreset(presetNamed('laundry').lines))
    const electricity = lines.find((line) => line.name === 'Electricity')!
    if (electricity.calc.kind === 'priced') electricity.calc.pricePaid = 1200
    const result = computeCost({ lines, yieldUnits: 1 })
    expect(result.unitCost.toNumber()).toBe(1000 + 1200 + 1000 + 1000 + 1000 + 1000 + 1000)
  })

  it('every starter preset except blank has at least one "running the business" line to remind beginners', () => {
    for (const preset of PRESETS.filter((candidate) => candidate.id !== 'blank')) {
      expect(
        preset.lines.some((line) => line.group === 'indirect'),
        preset.id,
      ).toBe(true)
    }
  })

  it('copyLinesWithNewIds keeps the amounts but changes the ids', () => {
    const original = fillInAmounts(linesFromPreset(presetNamed('food').lines))
    const copy = copyLinesWithNewIds(original)
    expect(copy.map((line) => line.name)).toEqual(original.map((line) => line.name))
    expect(copy[0].id).not.toBe(original[0].id)
    expect(copy[0].calc).toEqual(original[0].calc)
  })
})

describe('computeCostSkippingBrokenLines', () => {
  const brokenLine: CostLine = {
    id: 'cups',
    name: 'Flour',
    category: 'material',
    basis: 'perBatch',
    // a cup cannot become kg until grams-per-cup is entered
    calc: { kind: 'priced', pricePaid: 8000, purchaseQty: 1, purchaseUnit: 'kg', usedQty: 1, usedUnit: 'cup' },
  }
  const goodLine: CostLine = {
    id: 'labor',
    name: 'Labor',
    category: 'labor',
    basis: 'perBatch',
    calc: { kind: 'flat', amount: 20000 },
  }

  it('still shows a cost while one line is mid-edit, and says how many were skipped', () => {
    const { breakdown, skippedLineCount } = computeCostSkippingBrokenLines([brokenLine, goodLine], 5)
    expect(skippedLineCount).toBe(1)
    expect(breakdown?.unitCost.toNumber()).toBe(4000)
  })

  it('returns nothing when the yield is not valid yet', () => {
    expect(computeCostSkippingBrokenLines([goodLine], 0)).toEqual({ breakdown: null, skippedLineCount: 0 })
  })
})
