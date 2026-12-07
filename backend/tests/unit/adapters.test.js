const { extractFromJsonLd } = require('../../src/adapters/jsonLdAdapter');
const { extractFromHtml } = require('../../src/adapters/htmlAdapter');
const { extractProductData } = require('../../src/adapters');

describe('Site Adapters', () => {
  test('extracts Schema.org Product from JSON-LD @graph', () => {
    const html = `
      <html>
        <head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@graph": [
                { "@type": "WebPage", "name": "Store" },
                {
                  "@type": "Product",
                  "name": "Samsung 990 PRO 2TB",
                  "offers": {
                    "@type": "Offer",
                    "price": "139.99",
                    "availability": "https://schema.org/InStock",
                    "seller": { "@type": "Organization", "name": "StorageHub" }
                  }
                }
              ]
            }
          </script>
        </head>
      </html>
    `;

    const result = extractFromJsonLd(html);
    expect(result).toEqual({
      title: 'Samsung 990 PRO 2TB',
      price: 139.99,
      inStock: true,
      seller: 'StorageHub',
      adapter: 'json-ld'
    });
  });

  test('extracts product data using custom HTML CSS selectors', () => {
    const html = `
      <html>
        <body>
          <h2 class="prod-title">Keychron Q1 Pro</h2>
          <span class="prod-price">$169.50</span>
          <span class="prod-stock">In Stock</span>
          <span class="prod-seller">Keychron Direct</span>
        </body>
      </html>
    `;

    const result = extractFromHtml(html, {
      titleSelector: '.prod-title',
      priceSelector: '.prod-price',
      stockSelector: '.prod-stock',
      sellerSelector: '.prod-seller'
    });

    expect(result).toEqual({
      title: 'Keychron Q1 Pro',
      price: 169.5,
      inStock: true,
      seller: 'Keychron Direct',
      adapter: 'html-css'
    });
  });

  test('extracts Schema.org ProductGroup with hasVariant offers and priceSpecification', () => {
    const html = `
      <html>
        <head>
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "ProductGroup",
              "name": "Sony WH-1000XM5 Headphones",
              "brand": { "@type": "Brand", "name": "Sony" },
              "hasVariant": [
                {
                  "@type": "Product",
                  "offers": {
                    "@type": "Offer",
                    "availability": "https://schema.org/InStock",
                    "priceSpecification": { "@type": "UnitPriceSpecification", "price": "348.00" }
                  }
                }
              ]
            }
          </script>
        </head>
      </html>
    `;

    const result = extractFromJsonLd(html);
    expect(result).toEqual({
      title: 'Sony WH-1000XM5 Headphones',
      price: 348,
      inStock: true,
      seller: 'Sony',
      adapter: 'json-ld'
    });
  });

  test('extractProductData throws descriptive error when price cannot be extracted', () => {
    expect(() =>
      extractProductData({
        html: '<html><body><p>Empty page</p></body></html>',
        url: 'https://example.com/item'
      })
    ).toThrow(/Unable to extract product price/);
  });
});
