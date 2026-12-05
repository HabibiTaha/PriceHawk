const cheerio = require('cheerio');
const { parsePrice, normalizeStock } = require('../services/priceNormalizer');

/**
 * Recursively locates the first Schema.org Product node inside parsed JSON-LD.
 * Handles direct objects, arrays, and @graph containers.
 *
 * @param {unknown} node
 * @returns {object|null}
 */
function findProductNode(node) {
  if (!node || typeof node !== 'object') {
    return null;
  }

  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProductNode(item);
      if (found) return found;
    }
    return null;
  }

  const type = node['@type'];
  const isProduct = Array.isArray(type)
    ? type.some((t) => String(t).toLowerCase() === 'product')
    : String(type || '').toLowerCase() === 'product';

  if (isProduct) {
    return node;
  }

  if (Array.isArray(node['@graph'])) {
    return findProductNode(node['@graph']);
  }

  return null;
}

/**
 * Extracts normalized product metadata from Schema.org JSON-LD script tags.
 *
 * @param {string} html
 * @returns {{ title: string, price: number, inStock: boolean, seller: string, adapter: string }|null}
 */
function extractFromJsonLd(html) {
  const $ = cheerio.load(html);
  const scripts = $('script[type="application/ld+json"]');

  for (let i = 0; i < scripts.length; i += 1) {
    const raw = $(scripts[i]).html();
    if (!raw) continue;

    try {
      const parsed = JSON.parse(raw);
      const product = findProductNode(parsed);
      if (!product) continue;

      const offersRaw = product.offers;
      const offer = Array.isArray(offersRaw) ? offersRaw[0] : offersRaw;
      const price = parsePrice(offer?.price ?? offer?.lowPrice ?? product.price);

      if (price === null) continue;

      const title = String(product.name || $('title').text() || '').trim();
      const inStock = offer?.availability !== undefined
        ? normalizeStock(String(offer.availability))
        : true;
      const seller =
        offer?.seller?.name ||
        product.brand?.name ||
        (typeof product.brand === 'string' ? product.brand : null) ||
        'Retailer';

      return {
        title: title || 'Unknown Product',
        price,
        inStock,
        seller: String(seller).trim(),
        adapter: 'json-ld'
      };
    } catch {
      // Ignore malformed JSON-LD blocks and continue scanning
    }
  }

  return null;
}

module.exports = {
  extractFromJsonLd,
  findProductNode
};
