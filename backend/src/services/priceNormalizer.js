/**
 * Utilities for normalizing extracted retail prices, stock strings,
 * and computing percentage discounts against baseline prices.
 */

/**
 * Parses a raw price value (number or formatted currency string) into a 2-decimal float.
 * Handles formats like "$1,299.99", "CAD 549.00", "£49.95", and "549,99".
 *
 * @param {number|string|null|undefined} rawValue
 * @returns {number|null}
 */
function parsePrice(rawValue) {
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) && rawValue >= 0
      ? Number(rawValue.toFixed(2))
      : null;
  }

  if (typeof rawValue !== 'string') {
    return null;
  }

  const trimmed = rawValue.trim();
  if (!trimmed) {
    return null;
  }

  // Strip currency symbols, letters, and whitespace while keeping digits, commas, and dots.
  let cleaned = trimmed.replace(/[^0-9.,-]/g, '');
  if (!cleaned) {
    return null;
  }

  // Handle European decimal comma (e.g., "549,99") when no period is present.
  if (cleaned.includes(',') && !cleaned.includes('.')) {
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      cleaned = `${parts[0]}.${parts[1]}`;
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else {
    cleaned = cleaned.replace(/,/g, '');
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return Number(parsed.toFixed(2));
}

/**
 * Computes percentage drop from baselinePrice to currentPrice.
 * Returns 0 if baseline is invalid or price increased.
 *
 * @param {number} baselinePrice
 * @param {number} currentPrice
 * @returns {number}
 */
function calculateDropPercent(baselinePrice, currentPrice) {
  if (
    typeof baselinePrice !== 'number' ||
    typeof currentPrice !== 'number' ||
    !Number.isFinite(baselinePrice) ||
    !Number.isFinite(currentPrice) ||
    baselinePrice <= 0
  ) {
    return 0;
  }

  if (currentPrice >= baselinePrice) {
    return 0;
  }

  const drop = ((baselinePrice - currentPrice) / baselinePrice) * 100;
  return Number(drop.toFixed(2));
}

/**
 * Normalizes boolean, Schema.org availability URLs, or text badges into a boolean stock state.
 *
 * @param {boolean|string|null|undefined} rawStock
 * @returns {boolean}
 */
function normalizeStock(rawStock) {
  if (typeof rawStock === 'boolean') {
    return rawStock;
  }
  if (typeof rawStock !== 'string') {
    return false;
  }

  const text = rawStock.toLowerCase();
  if (
    text.includes('outofstock') ||
    text.includes('out of stock') ||
    text.includes('sold out') ||
    text.includes('unavailable') ||
    text.includes('discontinued')
  ) {
    return false;
  }

  return (
    text.includes('instock') ||
    text.includes('in stock') ||
    text.includes('available') ||
    text.includes('add to cart') ||
    text.includes('ships')
  );
}

module.exports = {
  parsePrice,
  calculateDropPercent,
  normalizeStock
};
