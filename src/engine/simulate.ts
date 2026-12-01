import { computeCost } from './costing'
import { toDecimal, toCentavos } from './money'
import { suggestPrice } from './pricing'
import type {
  Adjustment,
  CostInput,
  CostLine,
  PriceOptions,
  PricingStrategy,
  SimulationResult,
} from './types'

function matches(line: CostLine, target: Adjustment['target']): boolean {
  if (target === 'all') return true
  if ('lineId' in target) return line.id === target.lineId
  return line.category === target.category
}

/**
 * Returns NEW cost lines with the percentage changes applied.
 * The originals are never touched, so saved data cannot change by accident.
 * Percentages stack if several adjustments hit the same line.
 */
export function adjustLines(lines: CostLine[], adjustments: Adjustment[]): CostLine[] {
  return lines.map((line) => {
    let changeMultiplier = toDecimal(1)
    for (const adjustment of adjustments) {
      if (matches(line, adjustment.target)) {
        // +10% -> multiply by 1.10, -5% -> multiply by 0.95
        const adjustmentMultiplier = toDecimal(1).plus(toDecimal(adjustment.percent).div(100))
        changeMultiplier = changeMultiplier.times(adjustmentMultiplier)
      }
    }
    if (changeMultiplier.eq(1)) return line

    if (line.calc.kind === 'flat') {
      return { ...line, calc: { ...line.calc, amount: toCentavos(toDecimal(line.calc.amount).times(changeMultiplier)) } }
    }
    return { ...line, calc: { ...line.calc, pricePaid: toCentavos(toDecimal(line.calc.pricePaid).times(changeMultiplier)) } }
  })
}

/**
 * "What if costs change?" Runs the SAME costing and pricing code on temporary
 * values and compares against the current numbers.
 *
 * `simulatedStrategy` / `simulatedOptions` let you also test a different
 * profit target or rounding at the same time.
 */
export function simulate(args: {
  input: CostInput
  strategy: PricingStrategy
  options?: PriceOptions
  adjustments: Adjustment[]
  simulatedStrategy?: PricingStrategy
  simulatedOptions?: PriceOptions
}): SimulationResult {
  const { input, strategy, options = {}, adjustments } = args

  const curCost = computeCost(input)
  const curPrice = suggestPrice(curCost.unitCost, strategy, options)

  const simCost = computeCost({ ...input, lines: adjustLines(input.lines, adjustments) })
  const simPrice = suggestPrice(
    simCost.unitCost,
    args.simulatedStrategy ?? strategy,
    args.simulatedOptions ?? options,
  )

  return {
    current: { cost: curCost, price: curPrice },
    simulated: { cost: simCost, price: simPrice },
    diff: {
      unitCost: simPrice.unitCost - curPrice.unitCost,
      sellingPrice: simPrice.sellingPrice - curPrice.sellingPrice,
      profitPerUnit: simPrice.profitPerUnit - curPrice.profitPerUnit,
    },
  }
}
