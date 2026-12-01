import type { CostLine } from '../engine'
import type { Product, SharedBill, SharedExpense } from '../db'

/** Everything needed to turn a shared line into its real, current numbers. */
export type SharedContext = {
  shared: SharedExpense[]
  /** About how many units are made in a month. Needed to spread monthly bills. */
  unitsPerMonth?: number
}

/**
 * What a monthly bill adds to ONE unit: the monthly amount shared over the month's units.
 * Kept at full precision (₱10,000 ÷ 300 = ₱33.3333...). It is only rounded when the final price is.
 * Returns 0 while "units per month" is not filled in.
 */
export function billAmountPerUnit(bill: SharedBill, unitsPerMonth: number | undefined): number {
  if (bill.rule !== 'spread') return 0
  return unitsPerMonth !== undefined && unitsPerMonth > 0 ? bill.amount / unitsPerMonth : 0
}

/**
 * One line with the shared item's CURRENT values swapped in.
 * A line with no link, or whose item no longer exists, is returned as it is.
 */
export function resolveLine(line: CostLine, context: SharedContext): CostLine {
  if (!line.sharedId) return line
  const item = context.shared.find((candidate) => candidate.id === line.sharedId)
  if (!item) return line

  if (item.kind === 'supply' && line.calc.kind === 'priced') {
    return {
      ...line,
      calc: {
        ...line.calc,
        pricePaid: item.pricePaid,
        purchaseQty: item.purchaseQty,
        purchaseUnit: item.purchaseUnit,
      },
    }
  }

  if (item.kind === 'bill' && line.calc.kind === 'flat') {
    return item.rule === 'perBatch'
      ? { ...line, basis: 'perBatch', calc: { kind: 'flat', amount: item.amount } }
      : { ...line, basis: 'perUnit', calc: { kind: 'flat', amount: billAmountPerUnit(item, context.unitsPerMonth) } }
  }

  return line
}

export const resolveLines = (lines: CostLine[], context: SharedContext): CostLine[] =>
  lines.map((line) => resolveLine(line, context))

/** The product as the numbers see it: shared lines carry their current values. Never saved. */
export function withSharedCosts(product: Product, context: SharedContext): Product {
  if (!product.lines.some((line) => line.sharedId)) return product
  return { ...product, lines: resolveLines(product.lines, context) }
}

/** Turns a line into an ordinary one (the link is dropped, the values stay). */
export function unlinkLine(line: CostLine): CostLine {
  const { sharedId: _removed, ...rest } = line
  return rest
}

/** The new expense made when someone picks an item from the Shared list. */
export function lineFromShared(item: SharedExpense, context: SharedContext): CostLine {
  const base = { id: crypto.randomUUID(), name: item.name, category: '', sharedId: item.id }
  if (item.kind === 'supply') {
    return {
      ...base,
      group: 'direct',
      basis: 'perBatch',
      calc: {
        kind: 'priced',
        pricePaid: item.pricePaid,
        purchaseQty: item.purchaseQty,
        purchaseUnit: item.purchaseUnit,
        usedQty: 0,
        usedUnit: item.purchaseUnit,
      },
    }
  }
  const amount = item.rule === 'perBatch' ? item.amount : billAmountPerUnit(item, context.unitsPerMonth)
  return {
    ...base,
    group: 'indirect',
    basis: item.rule === 'perBatch' ? 'perBatch' : 'perUnit',
    calc: { kind: 'flat', amount },
  }
}
