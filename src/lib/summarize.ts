import {
  computeCost,
  suggestPrice,
  type Channel,
  type CostBreakdown,
  type PriceResult,
} from "../engine";
import type { Product } from "../db";

export type ProductSummary = { cost: CostBreakdown; price: PriceResult };

/**
 * Runs the engine on a saved product. Results are computed fresh every time,
 * never stored (inputs are saved, outputs are derived).
 *
 * `channel` is the place the product is sold (for example Shopee). Its fees are
 * taken out of the price, so the suggested price goes up to cover them.
 *
 * Returns null if the saved data is invalid, so one bad product can't break a whole page.
 */
export function summarizeProduct(
  product: Product,
  channel?: Channel,
): ProductSummary | null {
  try {
    const cost = computeCost({
      lines: product.lines,
      yieldUnits: product.yieldUnits,
    });
    const price = suggestPrice(cost.unitCost, product.strategy, {
      rounding: product.rounding,
      minPrice: product.minPrice,
      channel,
    });
    return { cost, price };
  } catch {
    return null;
  }
}
