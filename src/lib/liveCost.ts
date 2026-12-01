import { computeCost, lineBatchCost, type CostBreakdown, type CostLine } from '../engine'

/**
 * Cost for the live "cost per unit" display while the owner is still typing.
 *
 * computeCost() rejects the whole batch if ONE line is broken (say, a cup that cannot be
 * converted yet). While someone is mid-edit that would blank the display, so here
 * we skip the broken lines, count them, and let the UI say so.
 */
export function computeCostSkippingBrokenLines(
  lines: CostLine[],
  yieldUnits: number,
): { breakdown: CostBreakdown | null; skippedLineCount: number } {
  if (!(yieldUnits > 0)) return { breakdown: null, skippedLineCount: 0 }

  const workingLines = lines.filter((line) => {
    try {
      lineBatchCost(line, yieldUnits)
      return true
    } catch {
      return false
    }
  })

  return {
    breakdown: computeCost({ lines: workingLines, yieldUnits }),
    skippedLineCount: lines.length - workingLines.length,
  }
}
