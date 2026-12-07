const http = require('http');
const request = require('supertest');
const prisma = require('../../src/db');
const { createApp } = require('../../src/app');
const { ScraperWorker } = require('../../src/worker/scraperWorker');
const { RateLimiter } = require('../../src/services/rateLimiter');

describe('Integration: Price Drop -> Rule Engine -> Discord Webhook & Cooldown', () => {
  let server;
  let baseUrl;
  let app;
  let mockHttpPost;
  let createdWatchId;

  beforeAll(async () => {
    mockHttpPost = jest.fn().mockResolvedValue({ status: 204, data: null });

    const fastLimiter = new RateLimiter({ minDelayMs: 0, jitterMaxMs: 0 });
    const testWorker = new ScraperWorker({
      prismaClient: prisma,
      rateLimiter: fastLimiter,
      httpPost: mockHttpPost
    });

    app = createApp({ worker: testWorker });
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (createdWatchId) {
      await prisma.watch.delete({ where: { id: createdWatchId } }).catch(() => {});
    }
    await new Promise((resolve) => server.close(resolve));
    await prisma.$disconnect();
  });

  test('filters Refurbished trap, alerts Discord once on genuine drop, enforces cooldown, and recovers from HTTP 429', async () => {
    // 1. Create a watch pointing to the live test Mock Storefront
    const createRes = await request(app)
      .post('/api/watches')
      .send({
        url: `${baseUrl}/mock-store/products/gpu-rtx-4070`,
        productName: 'Integration Test GPU',
        baselinePrice: 599.99,
        rule: {
          targetPrice: 549.99,
          minDropPercent: 10,
          negativeKeywords: ['Refurbished', 'Open Box'],
          requireInStock: true,
          cooldownMinutes: 30,
          discordWebhookUrl: 'https://discord.com/api/webhooks/test/token'
        }
      });

    expect(createRes.status).toBe(201);
    createdWatchId = createRes.body.watch.id;

    // 2. Simulate "Refurbished" low-price trap -> should NOT alert Discord
    await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({
        title: 'NVIDIA GeForce RTX 4070 Super (Refurbished)',
        price: 479.99,
        inStock: true
      });

    const trapCheck = await request(app).post(`/api/watches/${createdWatchId}/check`);
    expect(trapCheck.status).toBe(200);
    expect(trapCheck.body.result.error).toBeUndefined();
    expect(trapCheck.body.result.evaluation.matched).toBe(false);
    expect(trapCheck.body.result.alertLog).toBeNull();
    expect(mockHttpPost).not.toHaveBeenCalled();

    // 3. Simulate genuine price drop + HTTP 429 transient rate limit -> should retry, match, and send Discord embed
    await request(app)
      .post('/mock-store/api/products/gpu-rtx-4070')
      .send({
        title: 'NVIDIA GeForce RTX 4070 Super 12GB',
        price: 519.99,
        inStock: true,
        simulate429Count: 1
      });

    const dropCheck = await request(app).post(`/api/watches/${createdWatchId}/check`);
    expect(dropCheck.status).toBe(200);
    expect(dropCheck.body.result.evaluation.matched).toBe(true);
    expect(dropCheck.body.result.retries).toBe(1);
    expect(dropCheck.body.result.rateLimitedCount).toBe(1);
    expect(dropCheck.body.result.alertLog.status).toBe('SENT');
    expect(mockHttpPost).toHaveBeenCalledTimes(1);

    const [calledUrl, embedPayload] = mockHttpPost.mock.calls[0];
    expect(calledUrl).toBe('https://discord.com/api/webhooks/test/token');
    expect(embedPayload.embeds[0].title).toContain('RTX 4070 Super');

    // 4. Re-poll immediately within 30m cooldown -> should suppress duplicate Discord call
    const cooldownCheck = await request(app).post(`/api/watches/${createdWatchId}/check`);
    expect(cooldownCheck.status).toBe(200);
    expect(cooldownCheck.body.result.evaluation.matched).toBe(true);
    expect(cooldownCheck.body.result.alertLog.status).toBe('SKIPPED_COOLDOWN');
    expect(mockHttpPost).toHaveBeenCalledTimes(1);

    // 4b. Reset cooldown and re-poll -> should deliver Discord embed again
    const resetCooldownRes = await request(app)
      .post('/api/alerts/reset-cooldowns')
      .send({ watchIds: [createdWatchId] });
    expect(resetCooldownRes.status).toBe(200);
    expect(resetCooldownRes.body.resetCount).toBe(1);

    const afterResetCheck = await request(app).post(`/api/watches/${createdWatchId}/check`);
    expect(afterResetCheck.status).toBe(200);
    expect(afterResetCheck.body.result.alertLog.status).toBe('SENT');
    expect(mockHttpPost).toHaveBeenCalledTimes(2);

    // 5. Verify CRUD, pause/resume, alerts API, and worker health endpoints
    const listRes = await request(app).get('/api/watches');
    expect(listRes.status).toBe(200);
    expect(listRes.body.watches.some((w) => w.id === createdWatchId)).toBe(true);

    const detailRes = await request(app).get(`/api/watches/${createdWatchId}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.watch.snapshots.length).toBeGreaterThanOrEqual(3);

    const pauseRes = await request(app)
      .patch(`/api/watches/${createdWatchId}/status`)
      .send({ status: 'PAUSED' });
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.watch.status).toBe('PAUSED');

    const alertsRes = await request(app).get('/api/alerts');
    expect(alertsRes.status).toBe(200);
    expect(alertsRes.body.alerts.length).toBeGreaterThanOrEqual(2);

    const configRes = await request(app).get('/api/alerts/config');
    expect(configRes.status).toBe(200);
    expect(typeof configRes.body.hasDefaultWebhook).toBe('boolean');

    const healthRes = await request(app).get('/api/worker/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.worker.totalPolled).toBeGreaterThanOrEqual(3);
  });
});
