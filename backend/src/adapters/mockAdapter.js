const { extractFromJsonLd } = require('./jsonLdAdapter');
const { extractFromHtml } = require('./htmlAdapter');

/**
 * Adapter dedicated to PriceHawk's local Mock Storefront (/mock-store/products/:slug).
 * Uses JSON-LD first and falls back to mock HTML data attributes.
 *
 * @param {string} html
 * @returns {{ title: string, price: number, inStock: boolean, seller: string, adapter: string }|null}
 */
function extractFromMockStore(html) {
  const jsonLdResult = extractFromJsonLd(html);
  if (jsonLdResult) {
    return { ...jsonLdResult, adapter: 'mock-store' };
  }

  const htmlResult = extractFromHtml(html, {
    titleSelector: '[data-product-title]',
    priceSelector: '[data-price]',
    stockSelector: '[data-stock]',
    sellerSelector: '[data-seller]'
  });

  return htmlResult ? { ...htmlResult, adapter: 'mock-store' } : null;
}

module.exports = {
  extractFromMockStore
};
