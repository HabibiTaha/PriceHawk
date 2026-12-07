const axios = require('axios');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Checks whether a watch has already dispatched a notification inside its cooldown window.
 * Counts both SENT and DRY_RUN logs so demos without a live Discord webhook also verify cooldowns.
 *
 * @param {import('@prisma/client').PrismaClient} prismaClient
 * @param {number} watchId
 * @param {number} cooldownMinutes
 * @returns {Promise<boolean>}
 */
async function isInCooldown(prismaClient, watchId, cooldownMinutes, cooldownResetAt) {
  if (!cooldownMinutes || cooldownMinutes <= 0) {
    return false;
  }

  const windowCutoffMs = Date.now() - cooldownMinutes * 60 * 1000;
  const resetMs = cooldownResetAt ? new Date(cooldownResetAt).getTime() : 0;
  const cutoff = new Date(
    Number.isFinite(resetMs) ? Math.max(windowCutoffMs, resetMs) : windowCutoffMs
  );

  const recentAlert = await prismaClient.alertLog.findFirst({
    where: {
      watchId,
      status: { in: ['SENT', 'DRY_RUN'] },
      NOT: [
        { message: { startsWith: 'Test Discord webhook' } },
        { message: { startsWith: '[Dry-Run Test]' } }
      ],
      sentAt: { gte: cutoff }
    },
    orderBy: { sentAt: 'desc' }
  });

  return Boolean(recentAlert);
}

/**
 * Builds a Discord Incoming Webhook payload containing a formatted product embed.
 *
 * @param {object} watch
 * @param {object} snapshot
 * @param {object} evalResult
 * @param {{ isTest?: boolean }} [options]
 * @returns {object}
 */
function formatEmbedTitle(baseTitle, evalResult, isTest) {
  if (isTest) return `[TEST] ${baseTitle}`;
  const pct = Number(evalResult?.dropPercent || 0).toFixed(1);
  if (evalResult?.eventType === 'RESTOCK_AND_DROP') {
    return `Back in Stock + ${pct}% Off: ${baseTitle}`;
  }
  if (evalResult?.eventType === 'RESTOCK') {
    return `Back in Stock: ${baseTitle}`;
  }
  if (evalResult?.eventType === 'PRICE_DROP') {
    return `Price Drop (-${pct}%): ${baseTitle}`;
  }
  return `Deal Alert: ${baseTitle}`;
}

function buildDiscordEmbed(watch, snapshot, evalResult, { isTest = false } = {}) {
  const baseTitle = snapshot.title || watch.productName;
  const currentPrice = Number(snapshot.price ?? watch.currentPrice ?? watch.baselinePrice);
  const baselinePrice = Number(watch.baselinePrice);
  const savings = Math.max(0, baselinePrice - currentPrice);
  const description = isTest
    ? 'Discord webhook connected and ready to deliver PriceHawk alerts.'
    : evalResult.summary;

  const fields = [
    {
      name: 'Current Price',
      value: `$${currentPrice.toFixed(2)}`,
      inline: true
    },
    {
      name: 'Baseline Price',
      value: `$${baselinePrice.toFixed(2)}`,
      inline: true
    },
    {
      name: 'Discount',
      value: `${Number(evalResult?.dropPercent || 0).toFixed(1)}%`,
      inline: true
    },
    {
      name: 'Stock Status',
      value: snapshot.inStock ? 'In Stock' : 'Out of Stock',
      inline: true
    },
    {
      name: 'Seller',
      value: snapshot.seller || watch.seller || 'Unknown',
      inline: true
    }
  ];

  if (!isTest && savings > 0.005) {
    fields.push({
      name: 'You Save',
      value: `$${savings.toFixed(2)}`,
      inline: true
    });
  }

  return {
    username: 'PriceHawk Monitor',
    embeds: [
      {
        title: formatEmbedTitle(baseTitle, evalResult, isTest),
        url: watch.url,
        description,
        color: isTest ? 0x5865f2 : 0x10b981,
        fields,
        footer: {
          text: 'PriceHawk • CPSC 3720'
        },
        timestamp: new Date().toISOString()
      }
    ]
  };
}

/**
 * Posts a Discord webhook payload with exponential backoff on HTTP 429 or 5xx errors.
 *
 * @param {string} webhookUrl
 * @param {object} payload
 * @param {{ maxRetries?: number, httpPost?: Function }} [options]
 * @returns {Promise<{ status: number, attempts: number }>}
 */
async function sendWebhookWithRetry(webhookUrl, payload, { maxRetries = 2, httpPost = axios.post } = {}) {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await httpPost(webhookUrl, payload, {
        timeout: 8000,
        headers: { 'Content-Type': 'application/json' }
      });
      return { status: response.status, attempts: attempt + 1 };
    } catch (error) {
      const status = error.response?.status;
      const isRetryable = status === 429 || (status >= 500 && status < 600) || !status;

      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }

      const retryAfterSec = Number.parseFloat(error.response?.data?.retry_after || error.response?.headers?.['retry-after']);
      const delayMs = Number.isFinite(retryAfterSec) && retryAfterSec > 0
        ? Math.round(retryAfterSec * 1000)
        : 500 * Math.pow(2, attempt);
      await sleep(delayMs);
    }
  }
  throw new Error('Webhook retry loop exited unexpectedly');
}

/**
 * Dispatches a Discord alert (respecting cooldowns and dry-run fallback) and records an AlertLog.
 *
 * @param {{
 *   prismaClient: import('@prisma/client').PrismaClient,
 *   watch: object,
 *   snapshot: object,
 *   rule: object,
 *   evalResult: object,
 *   httpPost?: Function
 * }} params
 * @returns {Promise<object>} Created AlertLog record
 */
async function dispatchAlert({ prismaClient, watch, snapshot, rule, evalResult, httpPost }) {
  const inCooldown = await isInCooldown(
    prismaClient,
    watch.id,
    rule.cooldownMinutes,
    rule.updatedAt
  );

  if (inCooldown) {
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'SKIPPED_COOLDOWN',
        message: `Cooldown active (${rule.cooldownMinutes}m): duplicate alert skipped at $${snapshot.price.toFixed(2)}.`,
        triggeredPrice: snapshot.price,
        dropPercent: evalResult.dropPercent
      }
    });
  }

  const webhookUrl = (rule.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL || '').trim();
  const payload = buildDiscordEmbed(watch, snapshot, evalResult);

  if (!webhookUrl) {
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'DRY_RUN',
        message: `[Dry-Run Preview] ${evalResult.summary} (no Discord webhook URL configured)`,
        triggeredPrice: snapshot.price,
        dropPercent: evalResult.dropPercent
      }
    });
  }

  try {
    await sendWebhookWithRetry(webhookUrl, payload, { httpPost });
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'SENT',
        message: evalResult.summary,
        triggeredPrice: snapshot.price,
        dropPercent: evalResult.dropPercent
      }
    });
  } catch (error) {
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'FAILED',
        message: `Discord dispatch failed: ${evalResult.summary}`,
        triggeredPrice: snapshot.price,
        dropPercent: evalResult.dropPercent,
        errorDetail: error.message
      }
    });
  }
}

/**
 * Sends a test Discord embed immediately to verify webhook connectivity.
 */
async function sendTestWebhook({ prismaClient, watch, webhookUrl, httpPost }) {
  const resolvedUrl = (webhookUrl || watch?.rule?.discordWebhookUrl || process.env.DISCORD_WEBHOOK_URL || '').trim();
  const snapshot = {
    title: watch.productName,
    price: watch.currentPrice ?? watch.baselinePrice,
    inStock: watch.inStock,
    seller: watch.seller || 'PriceHawk'
  };
  const payload = buildDiscordEmbed(watch, snapshot, { dropPercent: 0, summary: 'Test alert' }, { isTest: true });

  if (!resolvedUrl) {
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'DRY_RUN',
        message: '[Dry-Run Test] Webhook payload validated (add a Discord webhook URL to deliver live).',
        triggeredPrice: snapshot.price,
        dropPercent: 0
      }
    });
  }

  try {
    await sendWebhookWithRetry(resolvedUrl, payload, { httpPost });
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'SENT',
        message: 'Test Discord webhook embed delivered successfully.',
        triggeredPrice: snapshot.price,
        dropPercent: 0
      }
    });
  } catch (error) {
    return prismaClient.alertLog.create({
      data: {
        watchId: watch.id,
        channel: 'DISCORD',
        status: 'FAILED',
        message: 'Test Discord webhook failed.',
        triggeredPrice: snapshot.price,
        dropPercent: 0,
        errorDetail: error.message
      }
    });
  }
}

module.exports = {
  isInCooldown,
  buildDiscordEmbed,
  sendWebhookWithRetry,
  dispatchAlert,
  sendTestWebhook
};
