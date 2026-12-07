const express = require('express');
const prisma = require('../db');
const { sendTestWebhook } = require('../services/notifier');

/**
 * Creates the /api/alerts router for viewing alert logs and testing Discord webhooks.
 */
function createAlertsRouter() {
  const router = express.Router();

  // Check whether a default server Discord webhook is configured in .env
  router.get('/config', (_req, res) => {
    const hasDefaultWebhook = Boolean((process.env.DISCORD_WEBHOOK_URL || '').trim());
    res.json({ hasDefaultWebhook });
  });

  // Fetch recent alert logs with associated watch title
  router.get('/', async (req, res, next) => {
    try {
      const limit = Math.min(100, Number.parseInt(req.query.limit || '50', 10) || 50);
      const alerts = await prisma.alertLog.findMany({
        take: limit,
        orderBy: { sentAt: 'desc' },
        include: {
          watch: {
            select: { id: true, productName: true, url: true }
          }
        }
      });

      res.json({ alerts });
    } catch (err) {
      next(err);
    }
  });

  // Send an immediate test Discord embed for a watch
  router.post('/test', async (req, res, next) => {
    try {
      const { watchId, webhookUrl } = req.body || {};
      let watch = null;

      if (watchId) {
        watch = await prisma.watch.findUnique({
          where: { id: Number(watchId) },
          include: { rule: true }
        });
      } else {
        watch = await prisma.watch.findFirst({
          include: { rule: true },
          orderBy: { id: 'asc' }
        });
      }

      if (!watch) {
        return res.status(404).json({ error: 'No watch found to associate test alert.' });
      }

      const alertLog = await sendTestWebhook({
        prismaClient: prisma,
        watch,
        webhookUrl
      });

      return res.json({ alertLog });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}

module.exports = {
  createAlertsRouter
};
