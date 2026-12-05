const { calculateDropPercent } = require('./priceNormalizer');

/**
 * Parses negative keyword configurations stored as either a JSON string array
 * or a comma-separated list.
 *
 * @param {string|string[]|null|undefined} rawKeywords
 * @returns {string[]}
 */
function parseNegativeKeywords(rawKeywords) {
  if (Array.isArray(rawKeywords)) {
    return rawKeywords.map((kw) => String(kw).trim()).filter(Boolean);
  }
  if (typeof rawKeywords !== 'string' || !rawKeywords.trim()) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawKeywords);
    if (Array.isArray(parsed)) {
      return parsed.map((kw) => String(kw).trim()).filter(Boolean);
    }
  } catch {
    // Fall back to comma-separated string parsing.
  }

  return rawKeywords
    .split(',')
    .map((kw) => kw.trim())
    .filter(Boolean);
}

/**
 * Evaluates an extracted product snapshot against a Watch's compound alert Rule.
 * All configured conditions combine using logical AND.
 *
 * @param {{ title: string, price: number, inStock: boolean, seller?: string }} snapshot
 * @param {{ baselinePrice: number }} watch
 * @param {{
 *   targetPrice?: number|null,
 *   minDropPercent?: number|null,
 *   negativeKeywords?: string|string[],
 *   requireInStock?: boolean
 * }} rule
 * @returns {{ matched: boolean, dropPercent: number, reasons: string[], summary: string }}
 */
function evaluateRule(snapshot, watch, rule) {
  if (!rule) {
    return {
      matched: false,
      dropPercent: 0,
      reasons: ['No alert rule configured for this watch.'],
      summary: 'No rule configured'
    };
  }

  const reasons = [];
  const dropPercent = calculateDropPercent(watch.baselinePrice, snapshot.price);

  // 1. Stock requirement check
  if (rule.requireInStock && !snapshot.inStock) {
    reasons.push('Item is currently out of stock.');
  }

  // 2. Negative keyword exclusion check (title + seller)
  const keywords = parseNegativeKeywords(rule.negativeKeywords);
  const searchableText = `${snapshot.title || ''} ${snapshot.seller || ''}`.toLowerCase();
  for (const keyword of keywords) {
    if (searchableText.includes(keyword.toLowerCase())) {
      reasons.push(`Matched excluded keyword: "${keyword}".`);
    }
  }

  // 3. Target price ceiling check
  const hasTargetPrice = typeof rule.targetPrice === 'number' && Number.isFinite(rule.targetPrice);
  if (hasTargetPrice && snapshot.price > rule.targetPrice) {
    reasons.push(
      `Current price $${snapshot.price.toFixed(2)} exceeds target ceiling $${rule.targetPrice.toFixed(2)}.`
    );
  }

  // 4. Minimum percentage drop check
  const hasMinDrop = typeof rule.minDropPercent === 'number' && Number.isFinite(rule.minDropPercent);
  if (hasMinDrop && dropPercent < rule.minDropPercent) {
    reasons.push(
      `Price drop ${dropPercent.toFixed(1)}% is below required ${rule.minDropPercent.toFixed(1)}%.`
    );
  }

  // Ensure at least one trigger criterion is active
  if (!hasTargetPrice && !hasMinDrop && !rule.requireInStock) {
    reasons.push('Rule has no active price, drop percentage, or restock condition.');
  }

  const matched = reasons.length === 0;
  const summary = matched
    ? `Matched rule at $${snapshot.price.toFixed(2)} (-${dropPercent.toFixed(1)}% vs $${watch.baselinePrice.toFixed(2)})`
    : reasons.join(' ');

  return {
    matched,
    dropPercent,
    reasons,
    summary
  };
}

module.exports = {
  parseNegativeKeywords,
  evaluateRule
};
