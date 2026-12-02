import type { CostGroup, CostLine } from '../engine'
import type { Product } from '../db'

/**
 * Presets are just DATA: a list of starter expenses with the amounts left empty.
 * Adding a new business type later means adding one object to PRESETS, with no new code.
 */

export type PresetLine = Omit<CostLine, 'id'>

export type Preset = {
  id: string
  label: string
  description: string
  costingMethod: Product['costingMethod']
  yieldUnits: number
  lines: PresetLine[]
}

/** Extra unit suggestions on top of the convertible ones (g, kg, cup...). */
export const EXTRA_UNIT_SUGGESTIONS = ['kwh', 'load', 'hour', 'box', 'pack']

const flatLine = (
  name: string,
  category: string,
  basis: CostLine['basis'],
  group: CostGroup = 'direct',
): PresetLine => ({
  name,
  category,
  group,
  basis,
  calc: { kind: 'flat', amount: 0 },
})

const pricedLine = (name: string, category: string, basis: CostLine['basis'], unit: string): PresetLine => ({
  name,
  category,
  group: 'direct',
  basis,
  calc: { kind: 'priced', pricePaid: 0, purchaseQty: 1, purchaseUnit: unit, usedQty: 0, usedUnit: unit },
})

export const PRESETS: Preset[] = [
  {
    id: 'food',
    label: 'Food & bakery',
    description: 'You make items from ingredients: cakes, snacks, drinks.',
    costingMethod: 'production',
    yieldUnits: 1,
    lines: [
      pricedLine('Flour', 'supplies', 'perBatch', 'kg'),
      pricedLine('Sugar', 'supplies', 'perBatch', 'kg'),
      flatLine('Labor', 'labor', 'perBatch'),
      flatLine('Gas / electricity', 'electricity', 'perBatch', 'indirect'),
      flatLine('Rent', 'rent', 'perUnit', 'indirect'),
      flatLine('Packaging', 'packaging', 'perUnit'),
    ],
  },
  {
    id: 'laundry',
    label: 'Laundry & services',
    description: 'One job is one unit, like a load. Expenses are water, power, soap and your time.',
    costingMethod: 'production',
    yieldUnits: 1,
    lines: [
      flatLine('Water', 'electricity', 'perUnit'),
      pricedLine('Electricity', 'electricity', 'perUnit', 'kwh'),
      flatLine('Detergent', 'supplies', 'perUnit'),
      flatLine('Fabric softener', 'supplies', 'perUnit'),
      flatLine('Labor', 'labor', 'perUnit'),
      flatLine('Machine upkeep', 'other', 'perUnit', 'indirect'),
      flatLine('Rent', 'rent', 'perUnit', 'indirect'),
    ],
  },
  {
    id: 'reseller',
    label: 'Buy & resell',
    description: 'You buy finished items from a supplier and sell them again.',
    costingMethod: 'procurement',
    yieldUnits: 1,
    lines: [
      flatLine('Supplier price', 'purchase', 'perBatch'),
      flatLine('Shipping', 'shipping', 'perBatch'),
      flatLine('Rent or internet', 'rent', 'perUnit', 'indirect'),
      flatLine('Other expenses', 'other', 'perBatch'),
    ],
  },
  {
    id: 'blank',
    label: 'Start blank',
    description: 'No suggestions. Add exactly the expenses you have.',
    costingMethod: 'production',
    yieldUnits: 1,
    lines: [],
  },
]

export const newLineId = (): string => crypto.randomUUID()

/** Gives every starter line its own fresh id, so two products never share line ids. */
export function linesFromPreset(presetLines: PresetLine[]): CostLine[] {
  return presetLines.map((presetLine) => ({ ...structuredClone(presetLine), id: newLineId() }))
}

/** The same, for lines copied out of a template. */
export function copyLinesWithNewIds(lines: CostLine[]): CostLine[] {
  return lines.map((line) => ({ ...structuredClone(line), id: newLineId() }))
}

export function defaultCalcFor(kind: CostLine['calc']['kind']): CostLine['calc'] {
  return kind === 'flat'
    ? { kind: 'flat', amount: 0 }
    : { kind: 'priced', pricePaid: 0, purchaseQty: 1, purchaseUnit: 'kg', usedQty: 0, usedUnit: 'kg' }
}

export function createBlankLine(group: CostGroup = 'direct'): CostLine {
  return { id: newLineId(), name: '', category: '', group, basis: 'perBatch', calc: defaultCalcFor('flat') }
}
