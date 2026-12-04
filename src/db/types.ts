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
