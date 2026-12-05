const { extractFromJsonLd } = require('./jsonLdAdapter');
const { extractFromHtml } = require('./htmlAdapter');
const { extractFromMockStore } = require('./mockAdapter');

/**
 * Routes extraction to the best adapter based on URL and optional custom selectorConfig.
 *
 * @param {{ html: string, url: string, selectorConfig?: string|object|null }} params
 * @returns {{ title: string, price: number, inStock: boolean, seller: string, adapter: string }}
 */
function extractProductData({ html, url, selectorConfig }) {
  const parsedUrl = new URL(url);

  if (parsedUrl.pathname.startsWith('/mock-store')) {
    const mockResult = extractFromMockStore(html);
    if (mockResult) return mockResult;
  }

  // If custom CSS selectors are explicitly provided, try HTML adapter first.
  if (selectorConfig) {
    const customHtml = extractFromHtml(html, selectorConfig);
    if (customHtml) return customHtml;
  }

  // Default: Schema.org JSON-LD first, then generic HTML fallback.
  const jsonLd = extractFromJsonLd(html);
  if (jsonLd) return jsonLd;

  const fallbackHtml = extractFromHtml(html, selectorConfig);
  if (fallbackHtml) return fallbackHtml;

  throw new Error(`Unable to extract product price/title from ${url}`);
}

module.exports = {
  extractProductData
};
