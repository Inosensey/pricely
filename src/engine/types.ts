import type { Centavos, DecimalNumber } from './money'
import type { Unit } from './units'

/* ------------------------------------------------------------------ */
/* COSTING                                                             */
/* ------------------------------------------------------------------ */

/**
 * A cost line is ONE generic thing that costs money. The engine does not know
 * whether it is flour, water, electricity or shipping. That is just a label.
 * Categories are free text so business presets (Bakery, Laundry...) can rename them.
 */
export type CostLine = {
  id: string
  name: string
  /** Free-text label. Older lines have one ('material'...). New lines leave it empty and use `group`. */
  category: string
  /**
   * 'direct': goes into the product itself (supplies, packaging, labor).
   * 'indirect': keeps the business running (rent, electricity, delivery).
   * Missing means 'direct', so lines saved before this existed keep working.
   */
  group?: CostGroup
  /**
   * Set when this line was added from the Shared list. The shared item's CURRENT price (or monthly
   * amount) replaces the stored one when costs are worked out. The stored values stay as a fallback
   * in case the shared item is ever deleted.
   */
  sharedId?: string
  /**
   * 'perBatch': the cost is for the whole batch / purchase / shipment.
   * 'perUnit':  the cost is for each finished unit (e.g. packaging per cake).
   */
  basis: 'perBatch' | 'perUnit'
  /** Extra % lost to spillage, trimming, etc. 5 means the real cost is 5% higher. Default 0. */
  wastePercent?: number
  calc: FlatCalc | PricedCalc
}

/** Where an expense belongs. Both groups are added into the cost per unit the same way. */
export type CostGroup = 'direct' | 'indirect'

/** A plain peso amount: labor ₱200, shipping ₱300. */
export type FlatCalc = { kind: 'flat'; amount: Centavos }

/**
 * "I paid ₱80 for 1 kg, and this recipe uses 250 g."
 * Store exactly what the owner typed. Per-gram prices are computed, never stored.
 */
export type PricedCalc = {
  kind: 'priced'
  pricePaid: Centavos
  purchaseQty: number
  purchaseUnit: Unit
  usedQty: number
  usedUnit: Unit
  /** Only needed if purchase and used units cross weight <-> volume. */
  gramsPerCup?: number
}

export type CostInput = {
  lines: CostLine[]
  /** How many finished units one batch makes (5 cakes, 250 bottles, 1 laundry load). */
  yieldUnits: number
}

export type CostedLine = {
  id: string
  name: string
  category: string
  basis: CostLine['basis']
  /** Cost of this line for the WHOLE batch, full precision, in centavos. */
  batchCost: DecimalNumber
}

export type CostBreakdown = {
  lines: CostedLine[]
  byCategory: Record<string, DecimalNumber>
  totalBatchCost: DecimalNumber
  /** Full precision, NOT rounded (can have fractional centavos). */
  unitCost: DecimalNumber
  yieldUnits: number
}

/* ------------------------------------------------------------------ */
/* PRICING                                                             */
/* ------------------------------------------------------------------ */

/** Rates are fractions: 0.3 means 30%. */
export type PricingStrategy =
  | { type: 'markup'; rate: number } // profit = % of COST
  | { type: 'margin'; rate: number } // profit = % of SELLING PRICE
  | { type: 'fixedProfit'; amount: Centavos } // profit = peso amount per unit

/**
 * Where it is sold. Fees come OUT of the selling price.
 * feeRate: platform commission + payment fee + tax, combined, e.g. 0.12
 * fixedFee: flat fee per item in centavos
 */
export type Channel = {
  name?: string
  feeRate: number
  fixedFee: Centavos
}

/** Round the final price to a "nice" number. step 500 = nearest ₱5. */
export type RoundingRule = {
  step: Centavos
  direction: 'nearest' | 'up' | 'down'
}

export type PriceOptions = {
  channel?: Channel
  rounding?: RoundingRule
  /** Owner-set minimum selling price (centavos). Only produces a warning. */
  minPrice?: Centavos
}

export type PriceWarning = 'LOSS' | 'BELOW_MINIMUM'

export type PriceResult = {
  sellingPrice: Centavos
  unitCost: Centavos
  feesPerUnit: Centavos
  /** Selling price - fees - cost. Computed from the FINAL (rounded) price. */
  profitPerUnit: Centavos
  /** profit / selling price, e.g. 0.3103 */
  margin: number
  /** profit / cost, e.g. 0.45 */
  markup: number
  warnings: PriceWarning[]
}

/* ------------------------------------------------------------------ */
/* SIMULATOR                                                           */
/* ------------------------------------------------------------------ */

export type Adjustment = {
  target: { lineId: string } | { category: string } | 'all'
  /** 10 means +10%, -5 means -5%. */
  percent: number
}

export type SimulationResult = {
  current: { cost: CostBreakdown; price: PriceResult }
  simulated: { cost: CostBreakdown; price: PriceResult }
  /** simulated - current, in centavos */
  diff: { unitCost: Centavos; sellingPrice: Centavos; profitPerUnit: Centavos }
}
