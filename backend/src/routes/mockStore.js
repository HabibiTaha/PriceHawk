const express = require('express');

const MAX_SIMULATE_429 = 10;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const INITIAL_CATALOG = {
  'gpu-rtx-4070': {
    slug: 'gpu-rtx-4070',
    title: 'NVIDIA GeForce RTX 4070 Super 12GB',
    price: 599.99,
    inStock: true,
    seller: 'TechDirect Official',
    simulate429Count: 0,
    isBuiltIn: true
  },
  'keychron-q1-pro': {
    slug: 'keychron-q1-pro',
    title: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
    price: 199.0,
    inStock: false,
    seller: 'Keychron Store',
    simulate429Count: 0,
    isBuiltIn: true
  },
  'samsung-990-pro': {
    slug: 'samsung-990-pro',
    title: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD',
    price: 159.99,
    inStock: true,
    seller: 'StorageHub',
    simulate429Count: 0,
    isBuiltIn: true
  }
};

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

function slugifyTitle(title) {
  return String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Validates and normalizes fields for creating or updating a mock product.
 *
 * @param {object} body
 * @param {{ requireAll?: boolean }} [options]
 * @returns {{ errors: string[], updates: object }}
 */
function validateProductPayload(body, { requireAll = false } = {}) {
  const errors = [];
  const updates = {};

  if (body.title !== undefined || requireAll) {
    if (typeof body.title !== 'string' || !body.title.trim()) {
      errors.push('title must be a non-empty string.');
    } else if (body.title.trim().length > 160) {
      errors.push('title must be 160 characters or fewer.');
    } else {
      updates.title = body.title.trim();
    }
  }

  if (body.price !== undefined || requireAll) {
    const parsedPrice = typeof body.price === 'string' && body.price.trim() === ''
      ? Number.NaN
      : Number(body.price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      errors.push('price must be a finite number >= 0.');
    } else {
      updates.price = Number(parsedPrice.toFixed(2));
    }
  }

  if (body.inStock !== undefined || requireAll) {
    if (typeof body.inStock !== 'boolean') {
      errors.push('inStock must be a boolean.');
    } else {
      updates.inStock = body.inStock;
    }
  }

  if (body.seller !== undefined) {
    if (typeof body.seller !== 'string' || !body.seller.trim()) {
      errors.push('seller must be a non-empty string.');
    } else if (body.seller.trim().length > 80) {
      errors.push('seller must be 80 characters or fewer.');
    } else {
      updates.seller = body.seller.trim();
    }
  } else if (requireAll) {
    updates.seller = 'PriceHawk Mock Store';
  }

  if (body.simulate429Count !== undefined) {
    const parsedCount = Number(body.simulate429Count);
    if (
      !Number.isInteger(parsedCount) ||
      parsedCount < 0 ||
      parsedCount > MAX_SIMULATE_429
    ) {
      errors.push(`simulate429Count must be an integer between 0 and ${MAX_SIMULATE_429}.`);
    } else {
      updates.simulate429Count = parsedCount;
    }
  } else if (requireAll) {
    updates.simulate429Count = 0;
  }

  return { errors, updates };
}

function renderStorefrontShell({ title, body, maxWidth = 520 }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} | PriceHawk Mock Store</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: #0f172a;
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      padding: 48px 20px;
    }
    .container { width: 100%; max-width: ${maxWidth}px; }
    .card {
      background: #1e293b;
      border: 1px solid #334155;
      border-radius: 14px;
      padding: 28px;
      width: 100%;
    }
    .eyebrow { color: #94a3b8; font-size: 12px; letter-spacing: 0.06em; margin: 0 0 8px; }
    .nav-link {
      display: inline-block;
      margin-bottom: 16px;
      color: #38bdf8;
      text-decoration: none;
      font-size: 13px;
      font-weight: 500;
    }
    .nav-link:hover { text-decoration: underline; }
    h1 { margin: 0 0 12px; font-size: 22px; line-height: 1.3; }
    .badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
    }
    .in { background: #064e3b; color: #34d399; }
    .out { background: #7f1d1d; color: #fca5a5; }
    .price { font-size: 32px; font-weight: 800; margin: 16px 0; color: #38bdf8; }
    .meta { color: #cbd5e1; font-size: 14px; margin: 10px 0 0; }
    .grid { display: grid; gap: 14px; margin-top: 18px; }
    .item-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 16px 18px;
      border-radius: 10px;
      background: #0f172a;
      border: 1px solid #334155;
      text-decoration: none;
      color: inherit;
    }
    .item-row:hover { border-color: #38bdf8; }
    .item-price { font-size: 18px; font-weight: 700; color: #38bdf8; white-space: nowrap; }
  </style>
</head>
<body>
  <div class="container">
    ${body}
  </div>
</body>
</html>`;
}

function renderCatalogIndexPage(products) {
  const rowsHtml = products
    .map(
      (p) => `
      <a class="item-row" href="/mock-store/products/${encodeURIComponent(p.slug)}">
        <div>
          <div style="font-weight: 600; margin-bottom: 6px;">${escapeHtml(p.title)}</div>
          <div style="display: flex; align-items: center; gap: 10px; font-size: 13px; color: #94a3b8;">
            <span class="badge ${p.inStock ? 'in' : 'out'}">${p.inStock ? 'In Stock' : 'Out of Stock'}</span>
            <span>Seller: ${escapeHtml(p.seller)}</span>
          </div>
        </div>
        <div class="item-price">$${p.price.toFixed(2)}</div>
      </a>`
    )
    .join('');

  return renderStorefrontShell({
    title: 'Storefront Catalog',
    maxWidth: 720,
    body: `
      <main class="card">
        <p class="eyebrow">PRICEHAWK MOCK STOREFRONT</p>
        <h1>Available Demo Listings</h1>
        <p class="meta">Select any listing below to view its Schema.org JSON-LD and HTML markup used by PriceHawk's mock-store adapter.</p>
        <div class="grid">${rowsHtml}</div>
      </main>`
  });
}

function renderProductPage(product) {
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

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(product.title)} | PriceHawk Mock Store</title>
  <script type="application/ld+json">${serializeJsonForScript(jsonLd)}</script>
  <style>
    * { box-sizing: border-box; }
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; display: flex; justify-content: center; padding: 48px 20px; margin: 0; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 28px; max-width: 500px; width: 100%; }
    .nav-link { display: inline-block; margin-bottom: 14px; color: #38bdf8; text-decoration: none; font-size: 13px; }
    .nav-link:hover { text-decoration: underline; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .in { background: #064e3b; color: #34d399; }
    .out { background: #7f1d1d; color: #fca5a5; }
    .price { font-size: 32px; font-weight: 800; margin: 16px 0; color: #38bdf8; }
  </style>
</head>
<body>
  <main class="card">
    <a class="nav-link" href="/mock-store">&larr; All Mock Products</a>
    <p style="color:#94a3b8;font-size:12px;margin:0 0 8px;">PRICEHAWK MOCK STOREFRONT</p>
    <h1 data-product-title style="margin:0 0 8px;font-size:22px;">${escapeHtml(product.title)}</h1>
    <div class="price" data-price="${product.price.toFixed(2)}">$${product.price.toFixed(2)}</div>
    <p>
      <span class="badge ${product.inStock ? 'in' : 'out'}" data-stock="${product.inStock ? 'In Stock' : 'Out of Stock'}">
        ${product.inStock ? 'In Stock' : 'Out of Stock'}
      </span>
    </p>
    <p style="color:#cbd5e1;font-size:14px;margin-bottom:0;">Sold by: <strong data-seller>${escapeHtml(product.seller)}</strong></p>
  </main>
</body>
</html>`;
}

/**
 * Creates a self-contained Mock Storefront router for deterministic integration tests
 * and live presentation demos.
 */
function createMockStoreRouter() {
  const router = express.Router();
  let catalog = structuredClone(INITIAL_CATALOG);

  // Storefront index page (human-browsable list of mock listings)
  router.get(['/', '/products'], (_req, res) => {
    return res.type('html').send(renderCatalogIndexPage(Object.values(catalog)));
  });

  // Public HTML product page (renders Schema.org JSON-LD + semantic attributes)
  router.get('/products/:slug', (req, res) => {
    const product = catalog[req.params.slug];
    if (!product) {
      return res
        .status(404)
        .type('html')
        .send(
          renderStorefrontShell({
            title: 'Product Not Found',
            body: `
              <main class="card">
                <a class="nav-link" href="/mock-store">&larr; Back to Storefront</a>
                <h1>Mock Product Not Found</h1>
                <p class="meta">No mock listing exists for slug <code>${escapeHtml(req.params.slug)}</code>.</p>
              </main>`
          })
        );
    }

    if (product.simulate429Count > 0) {
      product.simulate429Count -= 1;
      res.set('Retry-After', '1');
      return res.status(429).send('Too Many Requests — Simulated HTTP 429');
    }

    return res.type('html').send(renderProductPage(product));
  });

  // List mock products for the Demo Simulator UI
  router.get('/api/products', (_req, res) => {
    res.json({ products: Object.values(catalog) });
  });

  // Create a custom mock product for ad-hoc testing
  router.post('/api/products', (req, res) => {
    const body = req.body || {};
    const { errors, updates } = validateProductPayload(body, { requireAll: true });

    const requestedSlug = typeof body.slug === 'string' && body.slug.trim()
      ? body.slug.trim().toLowerCase()
      : slugifyTitle(body.title);

    if (!requestedSlug || !SLUG_REGEX.test(requestedSlug)) {
      errors.unshift('slug must contain lowercase letters, numbers, and hyphens only.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(' ') });
    }

    if (catalog[requestedSlug]) {
      return res.status(409).json({ error: `Mock product "${requestedSlug}" already exists.` });
    }

    const created = {
      slug: requestedSlug,
      ...updates,
      isBuiltIn: false
    };
    catalog[requestedSlug] = created;

    return res.status(201).json({ product: created });
  });

  // Update a mock product's price, title, stock, seller, or 429 simulation
  router.post('/api/products/:slug', (req, res) => {
    const product = catalog[req.params.slug];
    if (!product) {
      return res.status(404).json({ error: 'Mock product not found' });
    }

    const { errors, updates } = validateProductPayload(req.body || {});
    if (errors.length > 0) {
      return res.status(400).json({ error: errors.join(' ') });
    }

    Object.assign(product, updates);
    return res.json({ product });
  });

  // Delete a custom mock product (built-in demo fixtures remain protected)
  router.delete('/api/products/:slug', (req, res) => {
    const product = catalog[req.params.slug];
    if (!product) {
      return res.status(404).json({ error: 'Mock product not found' });
    }
    if (product.isBuiltIn) {
      return res.status(400).json({ error: 'Built-in storefront fixtures cannot be deleted.' });
    }

    delete catalog[req.params.slug];
    return res.status(204).send();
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
