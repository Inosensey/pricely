import type { Centavos, Channel, CostLine, PricingStrategy, RoundingRule, Unit } from '../engine'

/**
 * What we SAVE. Rule: store inputs, never results you can recompute.
 * So there is no "unitCost" here. It is derived by the engine from `lines` + `yieldUnits`.
 */
export type Product = {
  /** Random UUID, not 1, 2, 3. Safe to merge between devices if we add sync later. */
  id: string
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
export type SavedChannel = Channel & { id: string; name: string }

/** Something you buy and use in many products, like flour. The price lives here once. */
export type SharedSupply = {
  id: string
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
  kind: 'bill'
  name: string
  rule: 'spread' | 'perBatch'
  amount: Centavos
}

export type SharedExpense = SharedSupply | SharedBill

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

/** One row of the settings table. Only one row exists, with key 'app'. */
export type SettingRow = { key: 'app'; value: AppSettings }
