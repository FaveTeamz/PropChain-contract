/**
 * Subscription form validation utilities.
 *
 * Validates inputs before they are submitted to the SorobanPay subscription contract.
 */

export type ValidationResult = { valid: true } | { valid: false; error: string };

const STRKEY_REGEX = /^G[A-Z2-7]{55}$/;

/** Validate a Stellar merchant address (G… strkey). */
export function validateMerchantAddress(address: string): ValidationResult {
  if (!address || address.trim() === "") {
    return { valid: false, error: "Merchant address is required." };
  }
  if (!STRKEY_REGEX.test(address.trim())) {
    return { valid: false, error: "Merchant address must be a valid Stellar G… address." };
  }
  return { valid: true };
}

/** Validate a Stellar token contract address (G… strkey). */
export function validateTokenAddress(address: string): ValidationResult {
  if (!address || address.trim() === "") {
    return { valid: false, error: "Token address is required." };
  }
  if (!STRKEY_REGEX.test(address.trim())) {
    return { valid: false, error: "Token address must be a valid Stellar G… address." };
  }
  return { valid: true };
}

/** Validate payment amount: must be a positive integer. */
export function validateAmount(amount: number): ValidationResult {
  if (!Number.isFinite(amount)) {
    return { valid: false, error: "Amount must be a number." };
  }
  if (amount <= 0) {
    return { valid: false, error: "Amount must be greater than zero." };
  }
  if (!Number.isInteger(amount)) {
    return { valid: false, error: "Amount must be a whole number (stroops)." };
  }
  return { valid: true };
}

/** Validate payment interval in seconds: must be a positive integer. */
export function validateInterval(seconds: number): ValidationResult {
  if (!Number.isFinite(seconds)) {
    return { valid: false, error: "Interval must be a number." };
  }
  if (seconds <= 0) {
    return { valid: false, error: "Interval must be greater than zero seconds." };
  }
  if (!Number.isInteger(seconds)) {
    return { valid: false, error: "Interval must be a whole number of seconds." };
  }
  return { valid: true };
}

export type SubscriptionFormInputs = {
  merchantAddress: string;
  tokenAddress: string;
  amount: number;
  interval: number;
};

/** Run all field validations and return a map of field -> error (or empty object if valid). */
export function validateSubscriptionForm(
  inputs: SubscriptionFormInputs
): Record<string, string> {
  const errors: Record<string, string> = {};

  const merchant = validateMerchantAddress(inputs.merchantAddress);
  if (!merchant.valid) errors.merchantAddress = merchant.error;

  const token = validateTokenAddress(inputs.tokenAddress);
  if (!token.valid) errors.tokenAddress = token.error;

  const amount = validateAmount(inputs.amount);
  if (!amount.valid) errors.amount = amount.error;

  const interval = validateInterval(inputs.interval);
  if (!interval.valid) errors.interval = interval.error;

  return errors;
}
