const request = require('supertest');
const { createApp } = require('../../src/app');
const { extractFromMockStore } = require('../../src/adapters/mockAdapter');

describe('Mock Storefront Routes & Validation', () => {
  let app;

  beforeEach(() => {
    app = createApp();
  });

  test('renders storefront index pages at /mock-store and /mock-store/products', async () => {
    const indexRes = await request(app).get('/mock-store');
    expect(indexRes.status).toBe(200);
    expect(indexRes.headers['content-type']).toMatch(/html/);
    expect(indexRes.text).toContain('NVIDIA GeForce RTX 4070 Super 12GB');
    expect(indexRes.text).toContain('Keychron Q1 Pro Wireless Mechanical Keyboard');

    const altRes = await request(app).get('/mock-store/products');
    expect(altRes.status).toBe(200);
    expect(altRes.text).toContain('Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD');
  });

  test('escapes </script> payloads safely in JSON-LD while remaining parseable by mockAdapter', async () => {
    const xssTitle = 'Monitor </script><script>alert("xss")</script> Pro';
    const updateRes = await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({
        title: xssTitle,
        price: '499.95',
        inStock: true
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.product.price).toBe(499.95);

    const htmlRes = await request(app).get('/mock-store/products/gpu-rtx-4070');
    expect(htmlRes.status).toBe(200);
    expect(htmlRes.text).not.toContain('</script><script>alert');

    const extracted = extractFromMockStore(htmlRes.text);
    expect(extracted).toMatchObject({
      title: xssTitle,
      price: 499.95,
      inStock: true,
      adapter: 'mock-store'
    });
  });

  test('rejects invalid update payloads with 400 Bad Request', async () => {
    const badPrice = await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({ price: -10 });
    expect(badPrice.status).toBe(400);
    expect(badPrice.body.error).toMatch(/price/i);

    const emptyTitle = await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({ title: '   ' });
    expect(emptyTitle.status).toBe(400);

    const badStock = await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({ inStock: 'yes' });
    expect(badStock.status).toBe(400);

    const bad429 = await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({ simulate429Count: 99 });
    expect(bad429.status).toBe(400);
  });

  test('supports creating custom listings, deleting them, protecting built-ins, and resetting catalog', async () => {
    const createRes = await request(app)
      .post('/mock-store/api/products')
      .send({
        title: 'LG UltraGear 27 OLED',
        price: 699.99,
        inStock: true,
        seller: 'DisplayHub'
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.product.slug).toBe('lg-ultragear-27-oled');
    expect(createRes.body.product.isBuiltIn).toBe(false);

    const dupRes = await request(app)
      .post('/mock-store/api/products')
      .send({
        title: 'LG UltraGear 27 OLED',
        price: 699.99,
        inStock: true
      });
    expect(dupRes.status).toBe(409);

    const pageRes = await request(app).get('/mock-store/products/lg-ultragear-27-oled');
    expect(pageRes.status).toBe(200);
    const extracted = extractFromMockStore(pageRes.text);
    expect(extracted).toMatchObject({
      title: 'LG UltraGear 27 OLED',
      price: 699.99,
      seller: 'DisplayHub'
    });

    const builtInDelete = await request(app).delete('/mock-store/api/products/gpu-rtx-4070');
    expect(builtInDelete.status).toBe(400);

    const customDelete = await request(app).delete('/mock-store/api/products/lg-ultragear-27-oled');
    expect(customDelete.status).toBe(204);

    const notFoundPage = await request(app).get('/mock-store/products/lg-ultragear-27-oled');
    expect(notFoundPage.status).toBe(404);
    expect(notFoundPage.headers['content-type']).toMatch(/html/);

    await request(app)
      .post('/mock-store/api/products/samsung-990-pro')
      .send({ price: 99.99 });
    const resetRes = await request(app).post('/mock-store/api/reset');
    expect(resetRes.status).toBe(200);
    const ssd = resetRes.body.products.find((p) => p.slug === 'samsung-990-pro');
    expect(ssd.price).toBe(159.99);
  });
});
