const express = require('express');

const INITIAL_CATALOG = {
  'gpu-rtx-4070': {
    slug: 'gpu-rtx-4070',
    title: 'NVIDIA GeForce RTX 4070 Super 12GB',
    price: 599.99,
    inStock: true,
    seller: 'TechDirect Official',
    simulate429Count: 0
  },
  'keychron-q1-pro': {
    slug: 'keychron-q1-pro',
    title: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
    price: 199.00,
    inStock: false,
    seller: 'Keychron Store',
    simulate429Count: 0
  },
  'samsung-990-pro': {
    slug: 'samsung-990-pro',
    title: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD',
    price: 159.99,
    inStock: true,
    seller: 'StorageHub',
    simulate429Count: 0
  }
};

/**
 * Creates a self-contained Mock Storefront router for deterministic integration tests
 * and live presentation demos.
 */
function createMockStoreRouter() {
  const router = express.Router();
  let catalog = structuredClone(INITIAL_CATALOG);

  /**
   * Escapes basic HTML characters in JSON-LD/HTML rendering.
   */
  const escapeHtml = (str) =>
    String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Public HTML product page (renders Schema.org JSON-LD + semantic attributes)
  router.get('/products/:slug', (req, res) => {
    const product = catalog[req.params.slug];
    if (!product) {
      return res.status(404).send('<h1>Mock Product Not Found</h1>');
    }

    if (product.simulate429Count > 0) {
      product.simulate429Count -= 1;
      res.set('Retry-After', '1');
      return res.status(429).send('Too Many Requests — Simulated HTTP 429');
    }

    const availabilityUrl = product.inStock
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';

    const jsonLd = {
      '@context': 'https://schema.org/',
      '@type': 'Product',
      name: product.title,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'USD',
        price: product.price.toFixed(2),
        availability: availabilityUrl,
        seller: {
          '@type': 'Organization',
          name: product.seller
        }
      }
    };

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(product.title)} | PriceHawk Mock Store</title>
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; display: flex; justify-content: center; padding: 48px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 28px; max-width: 480px; width: 100%; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .in { background: #064e3b; color: #34d399; }
    .out { background: #7f1d1d; color: #fca5a5; }
    .price { font-size: 32px; font-weight: 800; margin: 16px 0; color: #38bdf8; }
  </style>
</head>
<body>
  <main class="card">
    <p style="color:#94a3b8;font-size:12px;margin:0 0 8px;">PRICEHAWK MOCK STOREFRONT</p>
    <h1 data-product-title>${escapeHtml(product.title)}</h1>
    <div class="price" data-price="${product.price.toFixed(2)}">$${product.price.toFixed(2)}</div>
    <p>
      <span class="badge ${product.inStock ? 'in' : 'out'}" data-stock="${product.inStock ? 'In Stock' : 'Out of Stock'}">
        ${product.inStock ? 'In Stock' : 'Out of Stock'}
      </span>
    </p>
    <p style="color:#cbd5e1;font-size:14px;">Sold by: <strong data-seller>${escapeHtml(product.seller)}</strong></p>
  </main>
</body>
</html>`;

    return res.type('html').send(html);
  });

  // List mock products for the Demo Simulator UI
  router.get('/api/products', (_req, res) => {
    res.json({ products: Object.values(catalog) });
  });

  // Update a mock product's price, title, stock, seller, or 429 simulation
  router.post('/api/products/:slug', (req, res) => {
    const product = catalog[req.params.slug];
    if (!product) {
      return res.status(404).json({ error: 'Mock product not found' });
    }

    const { title, price, inStock, seller, simulate429Count } = req.body || {};
    if (typeof title === 'string' && title.trim()) product.title = title.trim();
    if (typeof price === 'number' && Number.isFinite(price) && price >= 0) {
      product.price = Number(price.toFixed(2));
    }
    if (typeof inStock === 'boolean') product.inStock = inStock;
    if (typeof seller === 'string' && seller.trim()) product.seller = seller.trim();
    if (typeof simulate429Count === 'number' && simulate429Count >= 0) {
      product.simulate429Count = Math.floor(simulate429Count);
    }

    return res.json({ product });
  });

  // Reset mock products back to baseline defaults
  router.post('/api/reset', (_req, res) => {
    catalog = structuredClone(INITIAL_CATALOG);
    res.json({ products: Object.values(catalog) });
  });

  return router;
}

module.exports = {
  createMockStoreRouter,
  INITIAL_CATALOG
};
