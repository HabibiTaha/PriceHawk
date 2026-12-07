/**
 * Computes the percentage discount needed to drop from `baselinePrice` to `targetPrice`,
 * matching the backend `calculateDropPercent` 2-decimal precision.
 *
 * @param {number|string} baselinePrice
 * @param {number|string} targetPrice
 * @returns {string} Stringified discount percentage (e.g. "50", "8.33"), or "" when cleared/invalid
 */
export function computeDiscountPercent(baselinePrice, targetPrice) {
  if (targetPrice === '' || targetPrice === null || targetPrice === undefined) {
    return '';
  }

  const baseline = Number(baselinePrice);
  const target = Number(targetPrice);
  if (!Number.isFinite(baseline) || baseline <= 0 || !Number.isFinite(target) || target < 0) {
    return '';
  }

  if (target >= baseline) {
    return '0';
  }

  const pct = ((baseline - target) / baseline) * 100;
  return String(Number(pct.toFixed(2)));
}
