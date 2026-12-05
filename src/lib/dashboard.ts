import { evaluatePrice, type PriceWarning } from '../engine'
import { db, listBusinesses } from '../db'
import type { ItemHistoryEntry, Product, SavedChannel, SharedHistoryEntry } from '../db'
import { findChannel } from './channels'
import { withPrevious } from './history'
import { getProductProblems } from './productProblems'
import { withSharedCosts, type SharedContext } from './sharedCosts'
import { summarizeProduct } from './summarize'

/** Why an item needs a look. One item can have several. */
export type AttentionKind = 'loss' | 'belowMinimum' | 'noPrice' | 'unfinished'

export type DashboardItem = {
  id: string
  name: string
  attention: AttentionKind[]
  /** Only for finished items. */
  unitCost?: number
  /** Only when a selling price is saved. Profit and margin are at THAT price, after fees. */
  sellingPrice?: number
  profit?: number
  margin?: number
}

/** Each item as it stands today, at the price the owner actually charges. */
export function buildDashboardItems(
  products: Product[],
  context: SharedContext,
  channels: SavedChannel[],
): DashboardItem[] {
  return products.map((product): DashboardItem => {
    const base = { id: product.id, name: product.name.trim() }
    const counted = withSharedCosts(product, context)
    const channel = findChannel(channels, product.channelId)
    const summary = getProductProblems(counted).length === 0 ? summarizeProduct(counted, channel) : null
    if (!summary) return { ...base, attention: ['unfinished'] }

    const unitCost = summary.price.unitCost
    if (product.sellingPrice === undefined) return { ...base, unitCost, attention: ['noPrice'] }

    const atPrice = evaluatePrice(summary.cost.unitCost, product.sellingPrice, { channel, minPrice: product.minPrice })
    const reasons: Record<PriceWarning, AttentionKind> = { LOSS: 'loss', BELOW_MINIMUM: 'belowMinimum' }
    return {
      ...base,
      unitCost,
      sellingPrice: product.sellingPrice,
      profit: atPrice.profitPerUnit,
      margin: atPrice.margin,
      attention: atPrice.warnings.map((warning) => reasons[warning]),
    }
  })
}

/**
 * Where to look first: items with a price, thinnest margin first (the ones that need action),
 * then items with no price yet, then unfinished ones.
 */
export function sortForDashboard(items: DashboardItem[]): DashboardItem[] {
  const rank = (item: DashboardItem) => (item.margin !== undefined ? 0 : item.unitCost !== undefined ? 1 : 2)
  return [...items].sort((a, b) => {
    if (rank(a) !== rank(b)) return rank(a) - rank(b)
    if (a.margin !== undefined && b.margin !== undefined && a.margin !== b.margin) return a.margin - b.margin
    return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  })
}

export const needsAttention = (items: DashboardItem[]) => items.filter((item) => item.attention.length > 0)

/** One recent change, ready to show. */
export type RecentChange =
  | {
      kind: 'item'
      at: number
      productId: string
      name: string
      price?: { from: number; to: number }
      cost?: { from: number; to: number }
    }
  | { kind: 'shared'; at: number; name: string; per: string; price: { from: number; to: number } }

/**
 * The newest changes, from item history and shared expense history together.
 * First entries (where nothing came before) are a starting point, not a change, so they are left out.
 */
export function buildRecentChanges(
  itemHistory: ItemHistoryEntry[],
  sharedHistory: SharedHistoryEntry[],
  products: Product[],
  limit: number,
): RecentChange[] {
  const names = new Map(products.map((product) => [product.id, product.name.trim()]))
  const changes: RecentChange[] = []

  for (const { entry, previous } of withPrevious(itemHistory, (a, b) => a.productId === b.productId)) {
    const name = names.get(entry.productId)
    if (!previous || name === undefined) continue
    const priceMoved =
      entry.sellingPrice !== undefined &&
      previous.sellingPrice !== undefined &&
      entry.sellingPrice !== previous.sellingPrice
    const costMoved = Math.abs(entry.unitCost - previous.unitCost) >= 0.5
    if (!priceMoved && !costMoved) continue
    changes.push({
      kind: 'item',
      at: entry.at,
      productId: entry.productId,
      name,
      price: priceMoved ? { from: previous.sellingPrice!, to: entry.sellingPrice! } : undefined,
      cost: costMoved ? { from: previous.unitCost, to: entry.unitCost } : undefined,
    })
  }
  for (const { entry, previous } of withPrevious(sharedHistory, (a, b) => a.sharedId === b.sharedId)) {
    if (!previous) continue
    changes.push({
      kind: 'shared',
      at: entry.at,
      name: entry.name,
      per: entry.per,
      price: { from: previous.price, to: entry.price },
    })
  }
  return changes.sort((a, b) => b.at - a.at).slice(0, limit)
}

export type OtherBusiness = { id: string; name: string; items: number; attention: number }

/** A quick look at the other businesses: how many items, and how many need attention. */
export async function summarizeOtherBusinesses(activeId: string): Promise<OtherBusiness[]> {
  const others = (await listBusinesses()).filter((business) => business.id !== activeId)
  return Promise.all(
    others.map(async (business) => {
      const [all, channels, shared] = await Promise.all([
        db.products.where('businessId').equals(business.id).toArray(),
        db.channels.where('businessId').equals(business.id).toArray(),
        db.sharedExpenses.where('businessId').equals(business.id).toArray(),
      ])
      const products = all.filter((product) => product.status === 'active')
      const items = buildDashboardItems(products, { shared, unitsPerMonth: business.unitsPerMonth }, channels)
      return { id: business.id, name: business.name, items: products.length, attention: needsAttention(items).length }
    }),
  )
}
