/**
 * Unit tests for frontend subscription form validation (issue #184).
 */

import { describe, it, expect } from "vitest";
import {
  validateMerchantAddress,
  validateTokenAddress,
  validateAmount,
  validateInterval,
  validateSubscriptionForm,
} from "./validation";

const VALID_ADDRESS = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

// ---------------------------------------------------------------------------
// Merchant address
// ---------------------------------------------------------------------------
describe("validateMerchantAddress", () => {
  it("rejects empty string", () => {
    const result = validateMerchantAddress("");
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error).toMatch(/required/i);
  });

  it("rejects an invalid address (too short)", () => {
    const result = validateMerchantAddress("GABC123");
    expect(result.valid).toBe(false);
  });

  it("rejects an address not starting with G", () => {
    const result = validateMerchantAddress("XAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN");
    expect(result.valid).toBe(false);
  });

  it("accepts a valid Stellar G… address", () => {
    expect(validateMerchantAddress(VALID_ADDRESS).valid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Token address
// ---------------------------------------------------------------------------
describe("validateTokenAddress", () => {
  it("rejects empty string", () => {
    const result = validateTokenAddress("");
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error).toMatch(/required/i);
  });

  it("rejects a non-strkey token address", () => {
    expect(validateTokenAddress("not-a-valid-address").valid).toBe(false);
  });

  it("accepts a valid Stellar token address", () => {
    expect(validateTokenAddress(VALID_ADDRESS).valid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Amount
// ---------------------------------------------------------------------------
describe("validateAmount", () => {
  it("rejects zero", () => {
    const result = validateAmount(0);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error).toMatch(/greater than zero/i);
  });

  it("rejects negative amounts", () => {
    expect(validateAmount(-1).valid).toBe(false);
  });

  it("rejects non-integer amounts", () => {
    expect(validateAmount(1.5).valid).toBe(false);
  });

  it("rejects NaN", () => {
    expect(validateAmount(NaN).valid).toBe(false);
  });

  it("accepts a positive integer amount", () => {
    expect(validateAmount(100).valid).toBe(true);
  });

  it("accepts 1 (minimum valid amount)", () => {
    expect(validateAmount(1).valid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Interval
// ---------------------------------------------------------------------------
describe("validateInterval", () => {
  it("rejects zero interval", () => {
    const result = validateInterval(0);
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.error).toMatch(/greater than zero/i);
  });

  it("rejects negative interval", () => {
    expect(validateInterval(-60).valid).toBe(false);
  });

  it("rejects fractional seconds", () => {
    expect(validateInterval(3600.5).valid).toBe(false);
  });

  it("accepts 1 second (minimum positive interval)", () => {
    expect(validateInterval(1).valid).toBe(true);
  });

  it("accepts typical weekly interval (604800 s)", () => {
    expect(validateInterval(604800).valid).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Full-form validation
// ---------------------------------------------------------------------------
describe("validateSubscriptionForm", () => {
  it("returns no errors for a fully valid form", () => {
    const errors = validateSubscriptionForm({
      merchantAddress: VALID_ADDRESS,
      tokenAddress: VALID_ADDRESS,
      amount: 500,
      interval: 3600,
    });
    expect(Object.keys(errors)).toHaveLength(0);
  });

  it("reports all four fields when all inputs are invalid", () => {
    const errors = validateSubscriptionForm({
      merchantAddress: "",
      tokenAddress: "bad",
      amount: 0,
      interval: -1,
    });
    expect(errors.merchantAddress).toBeDefined();
    expect(errors.tokenAddress).toBeDefined();
    expect(errors.amount).toBeDefined();
    expect(errors.interval).toBeDefined();
  });

  it("reports only the invalid field when only merchant is bad", () => {
    const errors = validateSubscriptionForm({
      merchantAddress: "not-valid",
      tokenAddress: VALID_ADDRESS,
      amount: 100,
      interval: 60,
    });
    expect(errors.merchantAddress).toBeDefined();
    expect(errors.tokenAddress).toBeUndefined();
    expect(errors.amount).toBeUndefined();
    expect(errors.interval).toBeUndefined();
  });
});
