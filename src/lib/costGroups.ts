import { lineBatchCost, toDecimal, type CostGroup, type CostLine, type DecimalNumber } from '../engine'

/** Order the groups are shown in. */
export const COST_GROUPS: CostGroup[] = ['direct', 'indirect']

/** Lines saved before groups existed have none, and count as going into the product. */
export const groupOf = (line: CostLine): CostGroup => line.group ?? 'direct'

/**
 * What one group costs for the whole batch. Lines that can't be worked out yet
 * (half-typed units, say) are skipped, the same way the live cost per unit does it.
 */
export function groupBatchTotal(lines: CostLine[], yieldUnits: number, group: CostGroup): DecimalNumber {
  const unitsInBatch = yieldUnits > 0 ? yieldUnits : 1
  let total = toDecimal(0)
  for (const line of lines) {
    if (groupOf(line) !== group) continue
    try {
      total = total.plus(lineBatchCost(line, unitsInBatch))
    } catch {
      // skipped on purpose
    }
  }
  return total
}
