require('dotenv').config();
const prisma = require('../src/db');

/**
 * Seeds realistic sample watches, rules, historical price snapshots,
 * and initial alert logs so the Chart.js dashboard and Demo Simulator
 * work immediately out of the box.
 */
async function seed() {
  const existing = await prisma.watch.count();
  if (existing > 0) {
    console.log(`Database already has ${existing} watch(es); skipping seed.`);
    return;
  }

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  // 1. Primary Demo Product (Mock Storefront GPU)
  await prisma.watch.create({
    data: {
      url: 'http://localhost:4000/mock-store/products/gpu-rtx-4070',
      domain: 'localhost',
      productName: 'NVIDIA GeForce RTX 4070 Super 12GB',
      status: 'ACTIVE',
      baselinePrice: 599.99,
      currentPrice: 599.99,
      inStock: true,
      seller: 'TechDirect Official',
      lastCheckedAt: new Date(now - 5 * 60 * 1000),
      rule: {
        create: {
          targetPrice: 549.99,
          minDropPercent: 8,
          negativeKeywords: JSON.stringify(['Refurbished', 'Open Box', 'Used']),
          requireInStock: true,
          cooldownMinutes: 30,
          discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL || null
        }
      },
      snapshots: {
        create: [
          { title: 'NVIDIA GeForce RTX 4070 Super 12GB', price: 619.99, inStock: true, seller: 'TechDirect Official', capturedAt: new Date(now - 6 * dayMs) },
          { title: 'NVIDIA GeForce RTX 4070 Super 12GB', price: 609.99, inStock: true, seller: 'TechDirect Official', capturedAt: new Date(now - 5 * dayMs) },
          { title: 'NVIDIA GeForce RTX 4070 Super 12GB', price: 599.99, inStock: true, seller: 'TechDirect Official', capturedAt: new Date(now - 4 * dayMs) },
          { title: 'NVIDIA GeForce RTX 4070 Super 12GB', price: 589.99, inStock: true, seller: 'TechDirect Official', capturedAt: new Date(now - 3 * dayMs) },
          { title: 'NVIDIA GeForce RTX 4070 Super 12GB', price: 604.99, inStock: false, seller: 'TechDirect Official', capturedAt: new Date(now - 2 * dayMs) },
          { title: 'NVIDIA GeForce RTX 4070 Super 12GB', price: 599.99, inStock: true, seller: 'TechDirect Official', capturedAt: new Date(now - 1 * dayMs) }
        ]
      }
    }
  });

  // 2. Restock Demo Product (Mock Storefront Keyboard - starts Out of Stock)
  await prisma.watch.create({
    data: {
      url: 'http://localhost:4000/mock-store/products/keychron-q1-pro',
      domain: 'localhost',
      productName: 'Keychron Q1 Pro Wireless Mechanical Keyboard',
      status: 'ACTIVE',
      baselinePrice: 199.00,
      currentPrice: 199.00,
      inStock: false,
      seller: 'Keychron Store',
      lastCheckedAt: new Date(now - 5 * 60 * 1000),
      rule: {
        create: {
          targetPrice: 179.00,
          minDropPercent: 10,
          negativeKeywords: JSON.stringify(['Refurbished', 'Open Box', 'Barebone']),
          requireInStock: true,
          cooldownMinutes: 30,
          discordWebhookUrl: process.env.DISCORD_WEBHOOK_URL || null
        }
      },
      snapshots: {
        create: [
          { title: 'Keychron Q1 Pro Wireless Mechanical Keyboard', price: 199.00, inStock: true, seller: 'Keychron Store', capturedAt: new Date(now - 4 * dayMs) },
          { title: 'Keychron Q1 Pro Wireless Mechanical Keyboard', price: 189.00, inStock: true, seller: 'Keychron Store', capturedAt: new Date(now - 2 * dayMs) },
          { title: 'Keychron Q1 Pro Wireless Mechanical Keyboard', price: 199.00, inStock: false, seller: 'Keychron Store', capturedAt: new Date(now - 1 * dayMs) }
        ]
      }
    }
  });

  // 3. Paused Watch Example (Demonstrates PAUSED status & historical chart)
  await prisma.watch.create({
    data: {
      url: 'http://localhost:4000/mock-store/products/samsung-990-pro',
      domain: 'localhost',
      productName: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD',
      status: 'PAUSED',
      baselinePrice: 179.99,
      currentPrice: 159.99,
      inStock: true,
      seller: 'StorageHub',
      lastCheckedAt: new Date(now - 30 * 60 * 1000),
      rule: {
        create: {
          targetPrice: 145.00,
          minDropPercent: 15,
          negativeKeywords: JSON.stringify(['Refurbished', 'Used']),
          requireInStock: true,
          cooldownMinutes: 60
        }
      },
      snapshots: {
        create: [
          { title: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD', price: 179.99, inStock: true, seller: 'StorageHub', capturedAt: new Date(now - 5 * dayMs) },
          { title: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD', price: 169.99, inStock: true, seller: 'StorageHub', capturedAt: new Date(now - 3 * dayMs) },
          { title: 'Samsung 990 PRO 2TB PCIe 4.0 NVMe SSD', price: 159.99, inStock: true, seller: 'StorageHub', capturedAt: new Date(now - 1 * dayMs) }
        ]
      }
    }
  });

  console.log('Seeded 3 sample watches with rules and price history.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
