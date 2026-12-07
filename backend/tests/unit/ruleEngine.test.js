const { evaluateRule, parseNegativeKeywords } = require('../../src/services/ruleEngine');

describe('ruleEngine', () => {
  const baseWatch = { baselinePrice: 599.99 };
  const baseRule = {
    targetPrice: 549.99,
    minDropPercent: 10,
    negativeKeywords: JSON.stringify(['Refurbished', 'Open Box']),
    requireInStock: true
  };

  test('matches when all compound conditions are satisfied', () => {
    const result = evaluateRule(
      {
        title: 'NVIDIA GeForce RTX 4070 Super 12GB',
        price: 519.99,
        inStock: true,
        seller: 'TechDirect Official'
      },
      baseWatch,
      baseRule
    );

    expect(result.matched).toBe(true);
    expect(result.eventType).toBe('PRICE_DROP');
    expect(result.dropPercent).toBeGreaterThan(13);
    expect(result.summary).toMatch(/Dropped \$80\.00 \(13\.3% off\) from \$599\.99 to \$519\.99/);
    expect(result.summary).not.toMatch(/Matched rule/);
    expect(result.reasons).toHaveLength(0);
  });

  test('describes back-in-stock transition plus price drop naturally', () => {
    const result = evaluateRule(
      {
        title: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
        price: 169.0,
        inStock: true
      },
      { baselinePrice: 199.0 },
      { targetPrice: 179.0, requireInStock: true },
      { previousPrice: 199.0, wasOutOfStock: true }
    );

    expect(result.matched).toBe(true);
    expect(result.eventType).toBe('RESTOCK_AND_DROP');
    expect(result.summary).toBe(
      'Back in stock! Price also dropped $30.00 (15.1% off) from $199.00 to $169.00.'
    );
  });

  test('rejects listing containing excluded keyword even when price is low', () => {
    const result = evaluateRule(
      {
        title: 'NVIDIA GeForce RTX 4070 Super (refurbished)',
        price: 449.99,
        inStock: true,
        seller: 'TechDirect'
      },
      baseWatch,
      baseRule
    );

    expect(result.matched).toBe(false);
    expect(result.reasons[0]).toMatch(/Excluded keyword/i);
  });

  test('rejects listing when out of stock and requireInStock is enabled', () => {
    const result = evaluateRule(
      {
        title: 'NVIDIA GeForce RTX 4070 Super',
        price: 499.99,
        inStock: false
      },
      baseWatch,
      baseRule
    );

    expect(result.matched).toBe(false);
    expect(result.reasons.some((r) => /out of stock/i.test(r))).toBe(true);
  });

  test('rejects listing when drop percentage is below threshold', () => {
    const result = evaluateRule(
      {
        title: 'NVIDIA GeForce RTX 4070 Super',
        price: 549.00,
        inStock: true
      },
      baseWatch,
      baseRule
    );

    expect(result.matched).toBe(false);
    expect(result.reasons.some((r) => /below required/i.test(r))).toBe(true);
  });

  test('supports restock-only rule when price thresholds are null', () => {
    const result = evaluateRule(
      { title: 'Keychron Q1 Pro', price: 199.0, inStock: true },
      { baselinePrice: 199.0 },
      { targetPrice: null, minDropPercent: null, negativeKeywords: '[]', requireInStock: true }
    );

    expect(result.matched).toBe(true);
  });

  test('parses comma-separated and JSON array negative keywords', () => {
    expect(parseNegativeKeywords('Refurbished, Open Box')).toEqual(['Refurbished', 'Open Box']);
    expect(parseNegativeKeywords('["Used","Renewed"]')).toEqual(['Used', 'Renewed']);
  });
});
