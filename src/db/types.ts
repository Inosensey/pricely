import type { Centavos, Channel, CostLine, PricingStrategy, RoundingRule, Unit } from '../engine'

/**
 * What we SAVE. Rule: store inputs, never results you can recompute.
 * So there is no "unitCost" here. It is derived by the engine from `lines` + `yieldUnits`.
 */
export type Product = {
  /** Random UUID, not 1, 2, 3. Safe to merge between devices if we add sync later. */
  id: string
  /** Which business this item belongs to (see `Business`). */
  businessId: string
  name: string
  description?: string
  category?: string
  sku?: string
  costingMethod: 'production' | 'procurement'
  status: 'active' | 'archived'

  /** The cost lines live INSIDE the product document (see db.ts for why). */
  lines: CostLine[]
  yieldUnits: number

  strategy: PricingStrategy
  rounding?: RoundingRule
  minPrice?: Centavos
  channelId?: string

  /** The price the owner SAVED. Suggestions and simulations never overwrite this. */
  sellingPrice?: Centavos

  /** Milliseconds since 1970 (Date.now()). */
  createdAt: number
  updatedAt: number
}

/**
 * "Save as my template": a reusable starting point made from a product.
 * Using a template creates a NEW product with a copy of these lines.
 */
export type ProductTemplate = {
  id: string
  name: string
  costingMethod: Product['costingMethod']
  yieldUnits: number
  lines: CostLine[]
  strategy: PricingStrategy
  rounding?: RoundingRule
  createdAt: number
}

/** A saved sales channel, e.g. "Shopee" with a 12% combined fee. */
export type SavedChannel = Channel & { id: string; businessId: string; name: string }

/** Something you buy and use in many products, like flour. The price lives here once. */
export type SharedSupply = {
  id: string
  businessId: string
  kind: 'supply'
  name: string
  pricePaid: Centavos
  purchaseQty: number
  purchaseUnit: Unit
}

/**
 * A bill that keeps the business running, like rent.
 * 'spread':   `amount` is per MONTH, shared over the units made in a month (see settings.unitsPerMonth).
 * 'perBatch': `amount` is charged once for every batch.
 */
export type SharedBill = {
  id: string
  businessId: string
  kind: 'bill'
  name: string
  rule: 'spread' | 'perBatch'
  amount: Centavos
}

export type SharedExpense = SharedSupply | SharedBill

/** What one cost line came to, per unit, when a history entry was made. Centavos, may be fractional. */
export type LineCostRecord = { name: string; cost: number }

/**
 * One entry in an item's price history: what the item's price and costs were at that moment.
 * Made when the owner leaves the item and something changed. Kept as a trail, never merged.
 */
export type ItemHistoryEntry = {
  id: string
  businessId: string
  productId: string
  at: number
  /** The price the owner charges (if one is saved). */
  sellingPrice?: Centavos
  /** Cost of one unit. */
  unitCost: number
  /** Cost of each line per unit, by line id. Comparing two entries shows which expense moved. */
  lines: Record<string, LineCostRecord>
}

/**
 * One entry in a shared expense's price history. Made when a shared expense is added and
 * every time its price is saved with a different value.
 */
export type SharedHistoryEntry = {
  id: string
  businessId: string
  sharedId: string
  at: number
  /** The name at that time, so it still reads well after the expense is renamed or deleted. */
  name: string
  kind: 'supply' | 'bill'
  /** Supply: price per unit bought (₱50 per kg). Bill: the amount. Centavos. */
  price: number
  /** What the price is "per": the unit for a supply ('kg'), or 'month' / 'batch' for a bill. */
  per: string
}

/** "Up 10%" or "down 5%", as typed in the simulator. The percent stays text while it is being typed. */
export type ScenarioChange = { direction: 'up' | 'down'; percentText: string }

/**
 * A saved "what if" for one item. It stores what the owner TYPED (like "flour up 20%"), never results,
 * so loading it later runs it against the item's latest costs.
 */
export type Scenario = {
  id: string
  businessId: string
  productId: string
  name: string
  createdAt: number
  /** "All costs" change. */
  allCosts: ScenarioChange
  /** Changes for single lines, by line id. */
  lines: Record<string, ScenarioChange>
  /** A different profit number to try, and which pricing style it belongs to. */
  target?: { type: 'markup' | 'margin' | 'fixedProfit'; value: number }
}

/** One item as it looked when a snapshot was taken. */
export type SnapshotItem = {
  productId: string
  name: string
  sellingPrice?: Centavos
  unitCost: number
  /** Profit per unit after the fees of the place it is sold. Only when a price is saved. */
  profit?: number
}

/** A named photo of a whole business: every finished item's price, cost and profit at that moment. */
export type Snapshot = {
  id: string
  businessId: string
  name: string
  createdAt: number
  items: SnapshotItem[]
}

/**
 * One business, like "Cakes by Ana" or "Laundry shop". Items, places you sell and shared expenses
 * each belong to exactly one business. Templates and backup reminders are shared by all of them.
 */
export type Business = {
  id: string
  name: string
  /** About how many units this business makes in a month. Used to spread its monthly bills. */
  unitsPerMonth?: number
  createdAt: number
}

/**
 * What the screens see: the saved settings, with the active business's own values filled in.
 * `businessName` and `unitsPerMonth` come from the active business, the rest are shared.
 */
export type AppSettings = {
  businessName: string
  currency: string
  defaultStrategy: PricingStrategy
  defaultRounding?: RoundingRule
  /** About how many units are made in a month, all products together. Used to spread monthly bills. */
  unitsPerMonth?: number
  /** Used for the "last backup: 12 days ago" reminder. */
  lastBackupAt?: number
}

/**
 * Rows of the settings table.
 * 'app':    settings shared by every business (older backups may also hold businessName / unitsPerMonth here).
 * 'active': the id of the business being shown.
 */
export type SettingRow = { key: 'app'; value: Partial<AppSettings> } | { key: 'active'; value: string }
