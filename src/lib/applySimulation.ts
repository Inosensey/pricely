import { adjustLines, type PricingStrategy } from '../engine'
import {
  getProduct,
  getSettings,
  listSharedExpenses,
  sharedPriceOf,
  updateProduct,
  updateSharedExpense,
  type NewSharedExpense,
  type Product,
  type SharedExpense,
} from '../db'
import { recordItemHistory } from './history'
import { buildAdjustments, changeToPercent, type SimulationInputs } from './runSimulation'

/** One shared expense (like flour) that the simulated change would move. */
export type SharedChange = {
  sharedId: string
  name: string
  /** Percent the shared expense would change by (all costs and the line's own change, combined). */
  percent: number
  from: { price: number; per: string }
  to: { price: number; per: string }
  /** What to save on the Shared page. */
  newInput: NewSharedExpense
  /** Every item that uses this expense, including this one, so the owner sees who else is affected. */
  itemIds: string[]
  /** The OTHER items' names, for the warning. */
  otherItemNames: string[]
  otherArchivedCount: number
}

export type ApplyPlan = {
  newPrice?: { from?: number; to: number }
  newStrategy?: { from: PricingStrategy; to: PricingStrategy }
  /** The item's own expenses (not from the Shared list) that would change. */
  ownLines: { id: string; name: string; percent: number }[]
  sharedChanges: SharedChange[]
}

export type ApplyChoices = {
  price: boolean
  target: boolean
  ownCosts: boolean
  /** Shared expenses the owner agreed to change for every item that uses them. */
  sharedIds: string[]
}

const linkedItem = (line: Product['lines'][number], shared: SharedExpense[]) =>
  line.sharedId ? shared.find((item) => item.id === line.sharedId) : undefined

/** A line's total change: "all costs" and its own change stack (multiply). In percent. */
function combinedPercent(lineId: string, inputs: SimulationInputs): number {
  const all = 1 + changeToPercent(inputs.allCosts) / 100
  const own = 1 + (inputs.lines[lineId] ? changeToPercent(inputs.lines[lineId]) : 0) / 100
  return Math.round((all * own - 1) * 100 * 10_000) / 10_000
}

function changedSharedExpense(item: SharedExpense, percent: number): NewSharedExpense {
  const { id: _id, businessId: _businessId, ...rest } = item
  const factor = 1 + percent / 100
  return item.kind === 'supply'
    ? ({ ...rest, pricePaid: Math.round(item.pricePaid * factor) } as NewSharedExpense)
    : ({ ...rest, amount: Math.round(item.amount * factor) } as NewSharedExpense)
}

/**
 * Works out what "Apply to item" would change, so the screen can show it before anything is saved.
 * `simulatedPrice` is the simulator's suggested price for the changed costs.
 */
export function buildApplyPlan(args: {
  product: Product
  inputs: SimulationInputs
  simulatedPrice: number
  shared: SharedExpense[]
  activeProducts: Product[]
  archivedProducts: Product[]
}): ApplyPlan {
  const { product, inputs, simulatedPrice, shared, activeProducts, archivedProducts } = args
  const plan: ApplyPlan = { ownLines: [], sharedChanges: [] }

  if (simulatedPrice !== product.sellingPrice) plan.newPrice = { from: product.sellingPrice, to: simulatedPrice }
  if (inputs.simulatedStrategy) plan.newStrategy = { from: product.strategy, to: inputs.simulatedStrategy }

  for (const line of product.lines) {
    const percent = combinedPercent(line.id, inputs)
    if (percent === 0) continue
    const item = linkedItem(line, shared)
    if (!item) {
      plan.ownLines.push({ id: line.id, name: line.name, percent })
      continue
    }
    if (plan.sharedChanges.some((change) => change.sharedId === item.id)) continue
    const users = (list: Product[]) => list.filter((other) => other.lines.some((l) => l.sharedId === item.id))
    const others = users(activeProducts).filter((other) => other.id !== product.id)
    const newInput = changedSharedExpense(item, percent)
    plan.sharedChanges.push({
      sharedId: item.id,
      name: item.name,
      percent,
      from: sharedPriceOf(item),
      to: sharedPriceOf({ ...newInput, id: item.id, businessId: item.businessId } as SharedExpense),
      newInput,
      itemIds: [product.id, ...others.map((other) => other.id)],
      otherItemNames: others.map((other) => other.name.trim() || '—'),
      otherArchivedCount: users(archivedProducts).length,
    })
  }
  return plan
}

/**
 * Saves what the owner ticked. Always on the LATEST saved data, and every affected item gets a
 * price history entry straight away, so the trail shows what this change did.
 */
export async function applySimulation(
  productId: string,
  plan: ApplyPlan,
  inputs: SimulationInputs,
  choices: ApplyChoices,
): Promise<void> {
  // 1. Shared expenses first, so the item's own numbers already follow them
  const chosenShared = plan.sharedChanges.filter((change) => choices.sharedIds.includes(change.sharedId))
  for (const change of chosenShared) await updateSharedExpense(change.sharedId, change.newInput)

  // 2. The item itself
  const saved = await getProduct(productId)
  if (!saved) throw new Error('Item not found')
  const shared = await listSharedExpenses()
  const patch: Partial<Product> = {}
  if (choices.price && plan.newPrice) patch.sellingPrice = plan.newPrice.to
  if (choices.target && plan.newStrategy) patch.strategy = plan.newStrategy.to
  if (choices.ownCosts && plan.ownLines.length > 0) {
    const ownLines = saved.lines.filter((line) => !linkedItem(line, shared))
    const adjusted = new Map(adjustLines(ownLines, buildAdjustments(inputs)).map((line) => [line.id, line]))
    patch.lines = saved.lines.map((line) => adjusted.get(line.id) ?? line)
  }
  if (Object.keys(patch).length > 0) await updateProduct(productId, patch)

  // 3. History for this item, and for every other item the shared change moved
  const context = { shared, unitsPerMonth: (await getSettings()).unitsPerMonth }
  const touchedIds = new Set([productId, ...chosenShared.flatMap((change) => change.itemIds)])
  for (const id of touchedIds) {
    const item = await getProduct(id)
    if (item) await recordItemHistory(item, context)
  }
}
