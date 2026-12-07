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

function buildMatchSummary({ snapshot, watch, rule, dropPercent, previousPrice, wasOutOfStock }) {
  const current = `$${snapshot.price.toFixed(2)}`;
  const baseline = `$${watch.baselinePrice.toFixed(2)}`;
  const savings = Math.max(0, watch.baselinePrice - snapshot.price);
  const recentDrop =
    typeof previousPrice === 'number' && Number.isFinite(previousPrice) && previousPrice > snapshot.price
      ? previousPrice - snapshot.price
      : 0;
  const hasTarget = typeof rule.targetPrice === 'number' && Number.isFinite(rule.targetPrice);

  if (wasOutOfStock && snapshot.inStock && savings > 0.005) {
    return {
      eventType: 'RESTOCK_AND_DROP',
      summary: `Back in stock! Price also dropped $${savings.toFixed(2)} (${dropPercent.toFixed(1)}% off) from ${baseline} to ${current}.`
    };
  }

  if (wasOutOfStock && snapshot.inStock) {
    return {
      eventType: 'RESTOCK',
      summary: `Back in stock at ${current} (previously out of stock).`
    };
  }

  if (savings > 0.005) {
    const targetNote = hasTarget && snapshot.price <= rule.targetPrice
      ? `, hitting your $${rule.targetPrice.toFixed(2)} target`
      : '';
    const recentNote =
      recentDrop > 0.005 && Math.abs(previousPrice - watch.baselinePrice) > 0.01
        ? ` (down $${recentDrop.toFixed(2)} from $${previousPrice.toFixed(2)})`
        : '';

    return {
      eventType: 'PRICE_DROP',
      summary: `Dropped $${savings.toFixed(2)} (${dropPercent.toFixed(1)}% off) from ${baseline} to ${current}${recentNote}${targetNote}.`
    };
  }

  if (hasTarget && snapshot.price <= rule.targetPrice) {
    return {
      eventType: 'TARGET_MET',
      summary: `Available at ${current}, meeting your $${rule.targetPrice.toFixed(2)} target.`
    };
  }

  return {
    eventType: 'TARGET_MET',
    summary: `In stock now at ${current}.`
  };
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
 * @param {{ previousPrice?: number|null, wasOutOfStock?: boolean }} [previousState]
 * @returns {{ matched: boolean, eventType: string|null, dropPercent: number, reasons: string[], summary: string }}
 */
function evaluateRule(snapshot, watch, rule, previousState = {}) {
  if (!rule) {
    return {
      matched: false,
      eventType: null,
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
  const { eventType, summary } = matched
    ? buildMatchSummary({
        snapshot,
        watch,
        rule,
        dropPercent,
        previousPrice: previousState.previousPrice,
        wasOutOfStock: Boolean(previousState.wasOutOfStock)
      })
    : { eventType: null, summary: reasons.join(' ') };

  return {
    matched,
    eventType,
    dropPercent,
    reasons,
    summary
  };
}

module.exports = {
  parseNegativeKeywords,
  evaluateRule
};
