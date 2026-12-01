import { describe, expect, it } from "vitest";
import type { Product, SavedChannel } from "../../db";
import { findChannel, getChannelErrors, hasChannelErrors } from "../channels";
import { summarizeProduct } from "../summarize";

const shopee: SavedChannel = {
  id: "shopee-id",
  name: "Shopee",
  feeRate: 0.12,
  fixedFee: 0,
};
const lazada: SavedChannel = {
  id: "lazada-id",
  name: "Lazada",
  feeRate: 0.1,
  fixedFee: 0,
};

describe("findChannel", () => {
  it('finds the place by id, and returns nothing for "in person" or an unknown id', () => {
    expect(findChannel([shopee, lazada], "lazada-id")).toBe(lazada);
    expect(findChannel([shopee, lazada], undefined)).toBeUndefined();
    expect(findChannel([shopee, lazada], "deleted-id")).toBeUndefined();
  });
});

describe("getChannelErrors", () => {
  it("accepts a name and a fee, including a fee of 0", () => {
    expect(
      hasChannelErrors(getChannelErrors({ name: "Shopee", feeRate: 0.12 })),
    ).toBe(false);
    expect(
      hasChannelErrors(getChannelErrors({ name: "Facebook", feeRate: 0 })),
    ).toBe(false);
  });

  it("asks for a name, and for a fee when the box is empty", () => {
    expect(getChannelErrors({ name: "   ", feeRate: undefined })).toEqual({
      name: "required",
      fee: "required",
    });
  });

  it("rejects a fee of 100% or more", () => {
    expect(getChannelErrors({ name: "X", feeRate: 1 })).toEqual({
      fee: "tooHigh",
    });
    expect(getChannelErrors({ name: "X", feeRate: 1.5 })).toEqual({
      fee: "tooHigh",
    });
  });
});

describe("summarizeProduct with a place", () => {
  // Unit cost ₱100 (10,000 centavos), 30% markup, one unit per batch
  const product: Product = {
    id: "p1",
    name: "Thing",
    costingMethod: "procurement",
    status: "active",
    lines: [
      {
        id: "l1",
        name: "Cost",
        category: "material",
        basis: "perBatch",
        calc: { kind: "flat", amount: 10000 },
      },
    ],
    yieldUnits: 1,
    strategy: { type: "markup", rate: 0.3 },
    createdAt: 0,
    updatedAt: 0,
  };

  it("without a place: the normal price (₱130.00)", () => {
    expect(summarizeProduct(product)?.price.sellingPrice).toBe(13000);
  });

  it("with a 12% place: the price goes up to cover the fees, and profit stays ₱30", () => {
    const price = summarizeProduct(product, shopee)?.price;
    expect(price?.sellingPrice).toBe(14773);
    expect(price?.feesPerUnit).toBe(1773);
    expect(price?.profitPerUnit).toBe(3000);
  });
});
