const {
  parsePrice,
  calculateDropPercent,
  normalizeStock
} = require('../../src/services/priceNormalizer');

describe('priceNormalizer', () => {
  describe('parsePrice', () => {
    test('parses US currency strings with commas', () => {
      expect(parsePrice('$1,299.99')).toBe(1299.99);
    });

    test('parses currency codes and whitespace', () => {
      expect(parsePrice('  CAD 549.00 ')).toBe(549);
    });

    test('parses European decimal comma format', () => {
      expect(parsePrice('549,99')).toBe(549.99);
    });

    test('returns rounded numeric prices directly', () => {
      expect(parsePrice(199.994)).toBe(199.99);
    });

    test('returns null for empty, negative, or non-numeric values', () => {
      expect(parsePrice('')).toBeNull();
      expect(parsePrice(null)).toBeNull();
      expect(parsePrice(-10)).toBeNull();
      expect(parsePrice('Free')).toBeNull();
    });
  });

  describe('calculateDropPercent', () => {
    test('computes accurate percentage drop', () => {
      expect(calculateDropPercent(599.99, 529.99)).toBe(11.67);
    });

    test('returns 0 when price increases or equals baseline', () => {
      expect(calculateDropPercent(500, 550)).toBe(0);
      expect(calculateDropPercent(500, 500)).toBe(0);
    });

    test('returns 0 for invalid baseline', () => {
      expect(calculateDropPercent(0, 100)).toBe(0);
    });
  });

  describe('normalizeStock', () => {
    test('recognizes Schema.org InStock and OutOfStock URLs', () => {
      expect(normalizeStock('https://schema.org/InStock')).toBe(true);
      expect(normalizeStock('https://schema.org/OutOfStock')).toBe(false);
    });

    test('recognizes human-readable retail stock labels', () => {
      expect(normalizeStock('In Stock - Ships today')).toBe(true);
      expect(normalizeStock('Sold Out')).toBe(false);
    });
  });
});
