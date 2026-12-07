const cheerio = require('cheerio');
const { parsePrice, normalizeStock } = require('../services/priceNormalizer');

const DEFAULT_SELECTORS = {
  titleSelector: 'h1, meta[property="og:title"]',
  priceSelector:
    'meta[property="product:price:amount"], meta[property="og:price:amount"], [data-price], [itemprop="price"], .price_color, .woocommerce-Price-amount, [data-testid="price"], .product-price, .price',
  stockSelector: '[data-stock], [itemprop="availability"], .instock, .stock-status, .availability',
  sellerSelector: '[data-seller], .seller-name, meta[property="og:site_name"]'
};

/**
 * Parses custom selectorConfig JSON or returns defaults.
 *
 * @param {string|object|null|undefined} selectorConfig
 * @returns {object}
 */
function resolveSelectors(selectorConfig) {
  if (!selectorConfig) return DEFAULT_SELECTORS;
  if (typeof selectorConfig === 'object') {
    return { ...DEFAULT_SELECTORS, ...selectorConfig };
  }
  try {
    return { ...DEFAULT_SELECTORS, ...JSON.parse(selectorConfig) };
  } catch {
    return DEFAULT_SELECTORS;
  }
}

/**
 * Extracts normalized product metadata from HTML using CSS selectors.
 *
 * @param {string} html
 * @param {string|object|null} [selectorConfig]
 * @returns {{ title: string, price: number, inStock: boolean, seller: string, adapter: string }|null}
 */
function extractFromHtml(html, selectorConfig) {
  const $ = cheerio.load(html);
  const selectors = resolveSelectors(selectorConfig);

  const titleEl = $(selectors.titleSelector).first();
  const title = (
    titleEl.attr('content') ||
    titleEl.text() ||
    $('title').text() ||
    ''
  ).trim();

  const priceEl = $(selectors.priceSelector).first();
  const rawPrice =
    priceEl.attr('data-price') ||
    priceEl.attr('content') ||
    priceEl.text();
  const price = parsePrice(rawPrice);

  if (price === null) {
    return null;
  }

  const stockEl = $(selectors.stockSelector).first();
  const rawStock = stockEl.attr('data-stock') || stockEl.attr('content') || stockEl.text();
  const inStock = rawStock ? normalizeStock(rawStock) : true;

  const sellerEl = $(selectors.sellerSelector).first();
  const seller = (
    sellerEl.attr('data-seller') ||
    sellerEl.attr('content') ||
    sellerEl.text() ||
    'Web Store'
  ).trim();

  return {
    title: title || 'Unknown Product',
    price,
    inStock,
    seller,
    adapter: 'html-css'
  };
}

module.exports = {
  extractFromHtml,
  resolveSelectors
};
