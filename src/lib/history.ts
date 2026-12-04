import { evaluatePrice, type Channel } from '../engine'
import { addItemHistoryIfChanged, type ItemRecord, type Product, type SavedChannel, type SnapshotItem } from '../db'
import { findChannel } from './channels'
import { computeCostSkippingBrokenLines } from './liveCost'
import { withSharedCosts, type SharedContext } from './sharedCosts'

/** Centavos with two decimals, so tiny floating point noise never looks like a change. */
const round2 = (value: number) => Math.round(value * 100) / 100

/**
 * What an item costs right now, line by line, with shared expenses at their current prices.
 * Returns null while the item is unfinished (no lines, or a line that can't be counted yet),
 * so half-typed numbers never end up in the history.
 */
export function buildItemRecord(product: Product, context: SharedContext): ItemRecord | null {
  const counted = withSharedCosts(product, context)
  if (counted.lines.length === 0) return null
  const { breakdown, skippedLineCount } = computeCostSkippingBrokenLines(counted.lines, counted.yieldUnits)
  if (!breakdown || skippedLineCount > 0) return null

  const lines: ItemRecord['lines'] = {}
  for (const line of breakdown.lines) {
    lines[line.id] = { name: line.name, cost: round2(line.batchCost.div(counted.yieldUnits).toNumber()) }
  }
  return {
    productId: product.id,
    sellingPrice: product.sellingPrice,
    unitCost: round2(breakdown.unitCost.toNumber()),
    lines,
  }
}

/** Called when the owner leaves an item. Adds a history entry only if something changed. */
export async function recordItemHistory(product: Product, context: SharedContext): Promise<boolean> {
  const record = buildItemRecord(product, context)
  if (!record) return false
  return addItemHistoryIfChanged(product.businessId, record)
}

/**
 * Every finished item as it is right now, for a snapshot or for "compare with now".
 * Unfinished items are counted in `skipped` instead.
 */
export function buildSnapshotItems(
  products: Product[],
  context: SharedContext,
  channels: SavedChannel[],
): { items: SnapshotItem[]; skipped: number } {
  const items: SnapshotItem[] = []
  for (const product of products) {
    const record = buildItemRecord(product, context)
    if (!record) continue
    const item: SnapshotItem = {
      productId: product.id,
      name: product.name.trim(),
      sellingPrice: product.sellingPrice,
      unitCost: record.unitCost,
    }
    if (product.sellingPrice !== undefined) {
      const channel: Channel | undefined = findChannel(channels, product.channelId)
      item.profit = evaluatePrice(record.unitCost, product.sellingPrice, { channel }).profitPerUnit
    }
    items.push(item)
  }
  return { items, skipped: products.length - items.length }
}

/** An older entry to compare a newer one with: the entry just before it in time. */
export function withPrevious<Entry extends { at: number }>(
  newestFirst: Entry[],
  sameThing: (a: Entry, b: Entry) => boolean = () => true,
): { entry: Entry; previous?: Entry }[] {
  return newestFirst.map((entry, index) => ({
    entry,
    previous: newestFirst.slice(index + 1).find((older) => sameThing(entry, older)),
  }))
}

export type LineChange = { id: string; name: string; from?: number; to?: number }

/** Which expense lines moved between two entries: added, removed, or a different cost per unit. */
export function diffLines(newer: ItemRecord['lines'], older: ItemRecord['lines']): LineChange[] {
  const changes: LineChange[] = []
  for (const id of new Set([...Object.keys(newer), ...Object.keys(older)])) {
    const to = newer[id]
    const from = older[id]
    if (!to && from) changes.push({ id, name: from.name, from: from.cost })
    else if (to && !from) changes.push({ id, name: to.name, to: to.cost })
    else if (to && from && Math.abs(to.cost - from.cost) >= 0.5) {
      changes.push({ id, name: to.name, from: from.cost, to: to.cost })
    }
  }
  return changes
}
