import {
  toDecimal,
  EngineError,
  toCentavos,
  type DecimalNumber,
  type DecimalInput,
} from "./money";
import type {
  Channel,
  PriceOptions,
  PriceResult,
  PriceWarning,
  PricingStrategy,
  RoundingRule,
} from "./types";

const NO_FEES: Channel = { feeRate: 0, fixedFee: 0 };

function checkChannel(channel: Channel) {
  if (channel.feeRate < 0 || channel.feeRate >= 1) {
    throw new EngineError(
      "INVALID_RATE",
      "Fee rate must be at least 0% and below 100%.",
    );
  }
  if (channel.fixedFee < 0) {
    throw new EngineError("INVALID_AMOUNT", "Fixed fee cannot be negative.");
  }
}

/** Round a price (full precision, centavos) to the owner's rule. Default: nearest centavo. */
export function applyRounding(
  price: DecimalNumber,
  rule?: RoundingRule,
): number {
  const roundingStep = rule?.step ?? 1;
  if (roundingStep <= 0)
    throw new EngineError(
      "INVALID_AMOUNT",
      "Rounding step must be above zero.",
    );

  // Example: price 14286 with a step of 500 -> 28.572 steps
  const stepsInPrice = price.div(roundingStep);
  const direction = rule?.direction ?? "nearest";
  const wholeSteps =
    direction === "up"
      ? stepsInPrice.ceil()
      : direction === "down"
        ? stepsInPrice.floor()
        : stepsInPrice.toDecimalPlaces(0, 4 /* ROUND_HALF_UP */);

  return wholeSteps.times(roundingStep).toNumber();
}

/**
 * Turn a strategy into a price, with fees taken into account.
 *
 * What must be true:  price - fees - cost = profit,  where  fees = price x feeRate + fixedFee
 *
 *   markup       profit = cost x markupRate  -> price = (cost + profit + fixedFee) / (1 - feeRate)
 *   fixedProfit  profit = amount             -> price = (cost + profit + fixedFee) / (1 - feeRate)
 *   margin       profit = price x margin     -> price = (cost + fixedFee) / (1 - feeRate - margin)
 *
 * With no fees (feeRate = 0, fixedFee = 0) these collapse to the formulas in the doc.
 */
export function exactPrice(
  unitCost: DecimalInput,
  strategy: PricingStrategy,
  channel: Channel = NO_FEES,
): DecimalNumber {
  const cost = toDecimal(unitCost);
  if (cost.isNegative())
    throw new EngineError("INVALID_AMOUNT", "Cost cannot be negative.");
  checkChannel(channel);

  const feeRate = toDecimal(channel.feeRate);
  const fixedFee = toDecimal(channel.fixedFee);
  const shareKeptAfterFees = toDecimal(1).minus(feeRate); // e.g. 12% fee -> 0.88 of each sale is kept

  switch (strategy.type) {
    case "markup": {
      if (strategy.rate < 0)
        throw new EngineError("INVALID_RATE", "Markup cannot be negative.");
      const profit = cost.times(strategy.rate);
      return cost.plus(profit).plus(fixedFee).div(shareKeptAfterFees);
    }
    case "fixedProfit": {
      if (strategy.amount < 0)
        throw new EngineError("INVALID_AMOUNT", "Profit cannot be negative.");
      return cost.plus(strategy.amount).plus(fixedFee).div(shareKeptAfterFees);
    }
    case "margin": {
      if (strategy.rate < 0)
        throw new EngineError("INVALID_RATE", "Margin cannot be negative.");
      const shareLeftToCoverCost = shareKeptAfterFees.minus(strategy.rate);
      if (shareLeftToCoverCost.lte(0)) {
        throw new EngineError(
          "INVALID_RATE",
          "Margin plus fees must be below 100%.",
        );
      }
      return cost.plus(fixedFee).div(shareLeftToCoverCost);
    }
  }
}

/**
 * The reverse direction: "I sell at this price, what do I earn?"
 * Everything is computed from the price actually charged, so rounded prices
 * show their TRUE profit and margin.
 */
export function evaluatePrice(
  unitCost: DecimalInput,
  sellingPrice: number,
  options: PriceOptions = {},
): PriceResult {
  const cost = toDecimal(unitCost);
  const channel = options.channel ?? NO_FEES;
  checkChannel(channel);
  if (sellingPrice < 0)
    throw new EngineError(
      "INVALID_AMOUNT",
      "Selling price cannot be negative.",
    );

  const fees = toDecimal(sellingPrice)
    .times(channel.feeRate)
    .plus(channel.fixedFee);
  const profit = toDecimal(sellingPrice).minus(fees).minus(cost);

  const warnings: PriceWarning[] = [];
  if (profit.isNegative()) warnings.push("LOSS");
  if (options.minPrice !== undefined && sellingPrice < options.minPrice)
    warnings.push("BELOW_MINIMUM");

  return {
    sellingPrice,
    unitCost: toCentavos(cost),
    feesPerUnit: toCentavos(fees),
    profitPerUnit: toCentavos(profit),
    margin: sellingPrice > 0 ? profit.div(sellingPrice).toNumber() : 0,
    markup: cost.gt(0) ? profit.div(cost).toNumber() : 0,
    warnings,
  };
}

/**
 * Cost + strategy -> suggested price.
 * Full precision all the way, round ONCE at the end, then re-evaluate from the rounded price.
 */
export function suggestPrice(
  unitCost: DecimalInput,
  strategy: PricingStrategy,
  options: PriceOptions = {},
): PriceResult {
  const exactSellingPrice = exactPrice(unitCost, strategy, options.channel);
  const roundedSellingPrice = applyRounding(
    exactSellingPrice,
    options.rounding,
  );
  return evaluatePrice(unitCost, roundedSellingPrice, options);
}
