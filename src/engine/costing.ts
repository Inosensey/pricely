import { toDecimal, EngineError, type DecimalNumber } from './money'
import { convert } from './units'
import type { CostBreakdown, CostInput, CostLine, CostedLine } from './types'

/**
 * Cost of ONE line for the whole batch, full precision, in centavos.
 *
 *  flat:   the amount as typed
 *  priced: (price paid / quantity bought) x quantity used (converted into the unit it was bought in)
 *
 * Then waste is added on top, and 'perUnit' lines are multiplied by the yield.
 */
export function lineBatchCost(line: CostLine, yieldUnits: number): DecimalNumber {
  let costBeforeWaste: DecimalNumber

  if (line.calc.kind === 'flat') {
    const flatCalc = line.calc
    if (flatCalc.amount < 0) {
      throw new EngineError('INVALID_AMOUNT', `"${line.name}" cannot be negative.`)
    }
    costBeforeWaste = toDecimal(flatCalc.amount)
  } else {
    const pricedCalc = line.calc
    if (pricedCalc.pricePaid < 0 || pricedCalc.usedQty < 0) {
      throw new EngineError('INVALID_AMOUNT', `"${line.name}" cannot be negative.`)
    }
    if (pricedCalc.purchaseQty <= 0) {
      throw new EngineError('INVALID_AMOUNT', `"${line.name}": purchase quantity must be above zero.`)
    }
    // Example: bought 1 kg for ₱80, used 250 g -> 0.25 kg of the purchase unit
    const quantityUsedInPurchaseUnit = convert(
      pricedCalc.usedQty,
      pricedCalc.usedUnit,
      pricedCalc.purchaseUnit,
      pricedCalc.gramsPerCup,
    )
    const pricePerPurchaseUnit = toDecimal(pricedCalc.pricePaid).div(pricedCalc.purchaseQty)
    costBeforeWaste = pricePerPurchaseUnit.times(quantityUsedInPurchaseUnit)
  }

  const wastePercent = line.wastePercent ?? 0
  if (wastePercent < 0) {
    throw new EngineError('INVALID_RATE', `"${line.name}": waste cannot be negative.`)
  }
  // 5% waste -> multiply by 1.05
  const wasteMultiplier = toDecimal(1).plus(toDecimal(wastePercent).div(100))
  const batchCostWithWaste = costBeforeWaste.times(wasteMultiplier)

  return line.basis === 'perUnit' ? batchCostWithWaste.times(yieldUnits) : batchCostWithWaste
}

/**
 * The ONE costing function. Production, procurement, laundry: all the same.
 *
 *  - Bakery:      ingredient lines + labor + packaging, yield = cakes per batch
 *  - Reseller:    'Supplier price' + 'Shipping' + 'Other' as flat lines, yield = quantity bought
 *  - Laundry:     water + electricity + detergent + labor, yield = loads
 */
export function computeCost(input: CostInput): CostBreakdown {
  const { lines, yieldUnits } = input
  if (!(yieldUnits > 0)) {
    throw new EngineError('INVALID_YIELD', 'Yield / quantity must be greater than zero.')
  }

  const costedLines: CostedLine[] = lines.map((line) => ({
    id: line.id,
    name: line.name,
    category: line.category,
    basis: line.basis,
    batchCost: lineBatchCost(line, yieldUnits),
  }))

  const costByCategory: Record<string, DecimalNumber> = {}
  let totalBatchCost = toDecimal(0)
  for (const costedLine of costedLines) {
    totalBatchCost = totalBatchCost.plus(costedLine.batchCost)
    const categoryCostSoFar = costByCategory[costedLine.category] ?? toDecimal(0)
    costByCategory[costedLine.category] = categoryCostSoFar.plus(costedLine.batchCost)
  }

  return {
    lines: costedLines,
    byCategory: costByCategory,
    totalBatchCost,
    unitCost: totalBatchCost.div(yieldUnits), // NOT rounded on purpose
    yieldUnits,
  }
}
