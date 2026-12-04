import {
  evaluatePrice,
  simulate,
  type Adjustment,
  type PriceOptions,
  type PriceResult,
  type PricingStrategy,
  type SimulationResult,
} from '../engine'
import type { Product, SavedChannel } from '../db'

/**
 * One "what if this cost changes" entry, exactly as the person typed it.
 * The percent stays text while they type, so half-typed numbers like "1." are fine.
 */
export type CostChange = {
  direction: 'up' | 'down'
  percentText: string
}

export const NO_CHANGE: CostChange = { direction: 'up', percentText: '' }

/**
 * Turns what was typed into a signed percent: up 10 becomes +10, down 10 becomes -10.
 * Empty or unreadable text means "no change". A cost can't fall by more than 100%,
 * so "down" is capped there (a cost can't go below zero).
 */
export function changeToPercent(change: CostChange): number {
  const typedPercent = Number(change.percentText)
  if (!Number.isFinite(typedPercent) || typedPercent <= 0) return 0
  return change.direction === 'up' ? typedPercent : -Math.min(typedPercent, 100)
}

export type SimulationInputs = {
  /** Applies to every cost line. Stacks (multiplies) with the per-line changes. */
  allCosts: CostChange
  /** Changes for single lines, by line id. */
  lines: Record<string, CostChange>
  /** A different profit target to try, e.g. "what if I want 35% margin?" */
  simulatedStrategy?: PricingStrategy
}

export type SimulationView = {
  result: SimulationResult
  /**
   * What the owner earns per unit if they keep charging their SAVED price,
   * before and after the cost changes. Missing when no price is saved.
   */
  keepPrice?: { now: PriceResult; ifChanged: PriceResult }
  /** False when nothing was changed, so the screen can say "change something above". */
  hasChanges: boolean
}

export function buildAdjustments(inputs: SimulationInputs): Adjustment[] {
  const adjustments: Adjustment[] = []

  const allCostsPercent = changeToPercent(inputs.allCosts)
  if (allCostsPercent !== 0) adjustments.push({ target: 'all', percent: allCostsPercent })

  for (const [lineId, change] of Object.entries(inputs.lines)) {
    const linePercent = changeToPercent(change)
    if (linePercent !== 0) adjustments.push({ target: { lineId }, percent: linePercent })
  }
  return adjustments
}

/**
 * "What if?" on top of the engine's simulate(). It only READS the product,
 * so nothing saved can change. Returns null if the product's data can't be calculated.
 */
export function runSimulation(
  product: Product,
  channel: SavedChannel | undefined,
  inputs: SimulationInputs,
): SimulationView | null {
  try {
    const adjustments = buildAdjustments(inputs)
    const priceOptions: PriceOptions = {
      rounding: product.rounding,
      minPrice: product.minPrice,
      channel,
    }

    const result = simulate({
      input: { lines: product.lines, yieldUnits: product.yieldUnits },
      strategy: product.strategy,
      options: priceOptions,
      adjustments,
      simulatedStrategy: inputs.simulatedStrategy,
    })

    const keepPrice =
      product.sellingPrice === undefined
        ? undefined
        : {
            now: evaluatePrice(result.current.cost.unitCost, product.sellingPrice, priceOptions),
            ifChanged: evaluatePrice(result.simulated.cost.unitCost, product.sellingPrice, priceOptions),
          }

    return {
      result,
      keepPrice,
      hasChanges: adjustments.length > 0 || inputs.simulatedStrategy !== undefined,
    }
  } catch {
    return null
  }
}
