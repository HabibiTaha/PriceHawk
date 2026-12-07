const {
  isInCooldown,
  buildDiscordEmbed,
  sendWebhookWithRetry,
  dispatchAlert,
  sendTestWebhook
} = require('../../src/services/notifier');

describe('Discord Notifier', () => {
  const watch = {
    id: 1,
    url: 'http://localhost:4000/mock-store/products/gpu-rtx-4070',
    productName: 'RTX 4070 Super',
    baselinePrice: 599.99,
    currentPrice: 519.99,
    inStock: true,
    seller: 'TechDirect',
    rule: { cooldownMinutes: 30, discordWebhookUrl: '' }
  };

  test('buildDiscordEmbed formats price, baseline, discount, and stock fields', () => {
    const payload = buildDiscordEmbed(
      watch,
      { title: 'RTX 4070 Super', price: 519.99, inStock: true, seller: 'TechDirect' },
      {
        eventType: 'PRICE_DROP',
        dropPercent: 13.33,
        summary: 'Dropped $80.00 (13.3% off) from $599.99 to $519.99.'
      }
    );

    expect(payload.username).toBe('PriceHawk Monitor');
    expect(payload.embeds).toHaveLength(1);
    expect(payload.embeds[0].title).toBe('Price Drop (-13.3%): RTX 4070 Super');
    expect(payload.embeds[0].description).toBe('Dropped $80.00 (13.3% off) from $599.99 to $519.99.');
    expect(payload.embeds[0].fields[0].value).toBe('$519.99');
    expect(payload.embeds[0].fields[2].value).toBe('13.3%');
    expect(payload.embeds[0].fields[5]).toEqual({ name: 'You Save', value: '$80.00', inline: true });
  });

  test('sendWebhookWithRetry retries on HTTP 429 and succeeds', async () => {
    const err429 = new Error('Rate limited');
    err429.response = { status: 429, data: { retry_after: 0.01 } };

    const httpPost = jest
      .fn()
      .mockRejectedValueOnce(err429)
      .mockResolvedValueOnce({ status: 204 });

    const res = await sendWebhookWithRetry('https://discord.com/api/webhooks/1/a', { content: 'hi' }, {
      maxRetries: 2,
      httpPost
    });

    expect(res.attempts).toBe(2);
    expect(httpPost).toHaveBeenCalledTimes(2);
  });

  test('dispatchAlert logs DRY_RUN when no webhook URL is configured', async () => {
    const createMock = jest.fn().mockImplementation(async ({ data }) => ({ id: 99, ...data }));
    const prismaMock = {
      alertLog: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: createMock
      }
    };

    const log = await dispatchAlert({
      prismaClient: prismaMock,
      watch,
      snapshot: { title: 'RTX 4070 Super', price: 519.99, inStock: true, seller: 'TechDirect' },
      rule: { cooldownMinutes: 30, discordWebhookUrl: null },
      evalResult: { dropPercent: 13.33, summary: 'Matched rule' }
    });

    expect(log.status).toBe('DRY_RUN');
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  test('sendTestWebhook logs FAILED if Discord returns non-retryable 400 error', async () => {
    const err400 = new Error('Bad Request');
    err400.response = { status: 400 };
    const httpPost = jest.fn().mockRejectedValue(err400);
    const prismaMock = {
      alertLog: {
        create: jest.fn().mockImplementation(async ({ data }) => ({ id: 100, ...data }))
      }
    };

    const log = await sendTestWebhook({
      prismaClient: prismaMock,
      watch,
      webhookUrl: 'https://discord.com/api/webhooks/invalid/url',
      httpPost
    });

    expect(log.status).toBe('FAILED');
    expect(log.errorDetail).toBe('Bad Request');
  });

  test('isInCooldown excludes test alerts and respects cooldownResetAt', async () => {
    const findFirstMock = jest.fn().mockResolvedValue(null);
    const prismaMock = { alertLog: { findFirst: findFirstMock } };
    const resetAt = new Date(Date.now() - 1000);

    const active = await isInCooldown(prismaMock, 1, 30, resetAt);
    expect(active).toBe(false);

    const queryWhere = findFirstMock.mock.calls[0][0].where;
    expect(queryWhere.NOT).toEqual([
      { message: { startsWith: 'Test Discord webhook' } },
      { message: { startsWith: '[Dry-Run Test]' } }
    ]);
    expect(queryWhere.sentAt.gte.getTime()).toBeGreaterThanOrEqual(resetAt.getTime());
  });
});
