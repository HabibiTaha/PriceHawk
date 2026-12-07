const express = require('express');
const prisma = require('../db');
const { parseNegativeKeywords } = require('../services/ruleEngine');

/**
 * Formats a watch record so negativeKeywords and selectorConfig are easy to consume.
 */
function serializeWatch(watch) {
  return {
    ...watch,
    rule: watch.rule
      ? {
          ...watch.rule,
          negativeKeywordsList: parseNegativeKeywords(watch.rule.negativeKeywords)
        }
      : null
  };
}

/**
 * Validates and extracts hostname from a product URL.
 */
function extractDomain(rawUrl) {
  const parsed = new URL(rawUrl);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('URL must use http:// or https://');
  }
  return parsed.hostname;
}

/**
 * Creates the /api/watches router.
 */
function createWatchesRouter(worker) {
  const router = express.Router();

  // List all watches with rules, recent snapshots, and recent alerts
  router.get('/', async (_req, res, next) => {
    try {
      const watches = await prisma.watch.findMany({
        include: {
          rule: true,
          snapshots: {
            orderBy: { capturedAt: 'desc' },
            take: 25
          },
          alertLogs: {
            orderBy: { sentAt: 'desc' },
            take: 5
          }
        },
        orderBy: { id: 'asc' }
      });

      res.json({ watches: watches.map(serializeWatch) });
    } catch (err) {
      next(err);
    }
  });

  // Get single watch with full chronological snapshot history for Chart.js
  router.get('/:id', async (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      if (Number.isNaN(id)) {
        return res.status(400).json({ error: 'Invalid watch ID' });
      }

      const watch = await prisma.watch.findUnique({
        where: { id },
        include: {
          rule: true,
          snapshots: { orderBy: { capturedAt: 'asc' } },
          alertLogs: { orderBy: { sentAt: 'desc' }, take: 20 }
        }
      });

      if (!watch) {
        return res.status(404).json({ error: 'Watch not found' });
      }

      return res.json({ watch: serializeWatch(watch) });
    } catch (err) {
      return next(err);
    }
  });

  // Create a new watch + rule
  router.post('/', async (req, res, next) => {
    try {
      const {
        url,
        productName,
        baselinePrice,
        selectorConfig,
        rule = {}
      } = req.body || {};

      if (!url || !productName || baselinePrice === undefined) {
        return res.status(400).json({
          error: 'url, productName, and baselinePrice are required.'
        });
      }

      let domain;
      try {
        domain = extractDomain(url);
      } catch {
        return res.status(400).json({ error: 'Invalid product URL.' });
      }

      const parsedBaseline = Number(baselinePrice);
      if (!Number.isFinite(parsedBaseline) || parsedBaseline <= 0) {
        return res.status(400).json({ error: 'baselinePrice must be a positive number.' });
      }

      const negKeywords = JSON.stringify(parseNegativeKeywords(rule.negativeKeywords));

      const created = await prisma.watch.create({
        data: {
          url: url.trim(),
          domain,
          productName: productName.trim(),
          baselinePrice: parsedBaseline,
          currentPrice: parsedBaseline,
          selectorConfig: selectorConfig ? JSON.stringify(selectorConfig) : null,
          rule: {
            create: {
              targetPrice:
                rule.targetPrice !== null && rule.targetPrice !== '' && rule.targetPrice !== undefined
                  ? Number(rule.targetPrice)
                  : null,
              minDropPercent:
                rule.minDropPercent !== null && rule.minDropPercent !== '' && rule.minDropPercent !== undefined
                  ? Number(rule.minDropPercent)
                  : null,
              negativeKeywords: negKeywords,
              requireInStock: rule.requireInStock !== undefined ? Boolean(rule.requireInStock) : true,
              cooldownMinutes:
                rule.cooldownMinutes !== undefined ? Math.max(0, Number(rule.cooldownMinutes)) : 30,
              discordWebhookUrl: rule.discordWebhookUrl ? String(rule.discordWebhookUrl).trim() : null
            }
          }
        },
        include: {
          rule: true,
          snapshots: true,
          alertLogs: true
        }
      });

      return res.status(201).json({ watch: serializeWatch(created) });
    } catch (err) {
      return next(err);
    }
  });

  // Update an existing watch & rule
  router.put('/:id', async (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      if (Number.isNaN(id)) {
        return res.status(400).json({ error: 'Invalid watch ID' });
      }

      const existing = await prisma.watch.findUnique({ where: { id }, include: { rule: true } });
      if (!existing) {
        return res.status(404).json({ error: 'Watch not found' });
      }

      const { url, productName, baselinePrice, status, selectorConfig, rule = {} } = req.body || {};
      let domain = existing.domain;
      let nextUrl = existing.url;
      let urlChanged = false;
      if (url && url.trim() !== existing.url) {
        try {
          domain = extractDomain(url);
          nextUrl = url.trim();
          urlChanged = true;
        } catch {
          return res.status(400).json({ error: 'Invalid product URL.' });
        }
      }

      let nextBaseline = existing.baselinePrice;
      if (baselinePrice !== undefined) {
        const parsedBaseline = Number(baselinePrice);
        if (!Number.isFinite(parsedBaseline) || parsedBaseline <= 0) {
          return res.status(400).json({ error: 'baselinePrice must be a positive number.' });
        }
        nextBaseline = parsedBaseline;
      }

      const updated = await prisma.watch.update({
        where: { id },
        data: {
          url: nextUrl,
          domain,
          productName: productName ? productName.trim() : existing.productName,
          baselinePrice: nextBaseline,
          ...(urlChanged
            ? {
                currentPrice: nextBaseline,
                seller: null,
                inStock: false,
                lastError: null,
                consecutiveFailures: 0
              }
            : {}),
          status: status || existing.status,
          selectorConfig:
            selectorConfig !== undefined
              ? selectorConfig
                ? JSON.stringify(selectorConfig)
                : null
              : existing.selectorConfig,
          rule: {
            upsert: {
              create: {
                targetPrice:
                  rule.targetPrice !== null && rule.targetPrice !== '' && rule.targetPrice !== undefined
                    ? Number(rule.targetPrice)
                    : null,
                minDropPercent:
                  rule.minDropPercent !== null && rule.minDropPercent !== '' && rule.minDropPercent !== undefined
                    ? Number(rule.minDropPercent)
                    : null,
                negativeKeywords: JSON.stringify(parseNegativeKeywords(rule.negativeKeywords)),
                requireInStock: rule.requireInStock !== undefined ? Boolean(rule.requireInStock) : true,
                cooldownMinutes:
                  rule.cooldownMinutes !== undefined ? Math.max(0, Number(rule.cooldownMinutes)) : 30,
                discordWebhookUrl: rule.discordWebhookUrl ? String(rule.discordWebhookUrl).trim() : null
              },
              update: {
                targetPrice:
                  rule.targetPrice !== undefined
                    ? rule.targetPrice === null || rule.targetPrice === ''
                      ? null
                      : Number(rule.targetPrice)
                    : existing.rule?.targetPrice,
                minDropPercent:
                  rule.minDropPercent !== undefined
                    ? rule.minDropPercent === null || rule.minDropPercent === ''
                      ? null
                      : Number(rule.minDropPercent)
                    : existing.rule?.minDropPercent,
                negativeKeywords:
                  rule.negativeKeywords !== undefined
                    ? JSON.stringify(parseNegativeKeywords(rule.negativeKeywords))
                    : existing.rule?.negativeKeywords ?? '[]',
                requireInStock:
                  rule.requireInStock !== undefined
                    ? Boolean(rule.requireInStock)
                    : existing.rule?.requireInStock ?? true,
                cooldownMinutes:
                  rule.cooldownMinutes !== undefined
                    ? Math.max(0, Number(rule.cooldownMinutes))
                    : existing.rule?.cooldownMinutes ?? 30,
                discordWebhookUrl:
                  rule.discordWebhookUrl !== undefined
                    ? rule.discordWebhookUrl
                      ? String(rule.discordWebhookUrl).trim()
                      : null
                    : existing.rule?.discordWebhookUrl
              }
            }
          }
        },
        include: {
          rule: true,
          snapshots: { orderBy: { capturedAt: 'desc' }, take: 25 },
          alertLogs: { orderBy: { sentAt: 'desc' }, take: 5 }
        }
      });

      return res.json({ watch: serializeWatch(updated) });
    } catch (err) {
      return next(err);
    }
  });

  // Pause or resume a watch
  router.patch('/:id/status', async (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      const { status } = req.body || {};
      if (!['ACTIVE', 'PAUSED'].includes(status)) {
        return res.status(400).json({ error: 'status must be ACTIVE or PAUSED.' });
      }

      const updated = await prisma.watch.update({
        where: { id },
        data: { status, lastError: null, consecutiveFailures: 0 },
        include: { rule: true }
      });
      return res.json({ watch: serializeWatch(updated) });
    } catch (err) {
      if (err.code === 'P2025') {
        return res.status(404).json({ error: 'Watch not found' });
      }
      return next(err);
    }
  });

  // Trigger an immediate scrape & rule evaluation for a single watch
  router.post('/:id/check', async (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      if (Number.isNaN(id)) {
        return res.status(400).json({ error: 'Invalid watch ID' });
      }
      const result = await worker.pollWatchById(id);
      return res.json({ result });
    } catch (err) {
      if (err.status === 404) {
        return res.status(404).json({ error: err.message });
      }
      return next(err);
    }
  });

  // Delete a watch (cascades snapshots & alert logs)
  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Number.parseInt(req.params.id, 10);
      await prisma.watch.delete({ where: { id } });
      return res.status(204).send();
    } catch (err) {
      if (err.code === 'P2025') {
        return res.status(404).json({ error: 'Watch not found' });
      }
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createWatchesRouter
};
