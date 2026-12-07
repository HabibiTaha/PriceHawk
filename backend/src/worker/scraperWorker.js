const cron = require('node-cron');
const prisma = require('../db');
const { RateLimiter } = require('../services/rateLimiter');
const { extractProductData } = require('../adapters');
const { evaluateRule } = require('../services/ruleEngine');
const { dispatchAlert } = require('../services/notifier');

/**
 * Coordinates scheduled and manual scraping cycles, rule evaluation,
 * Discord alerting, and worker health telemetry.
 */
class ScraperWorker {
  constructor({ prismaClient = prisma, rateLimiter = new RateLimiter(), httpClient, httpPost } = {}) {
    this.prisma = prismaClient;
    this.rateLimiter = rateLimiter;
    this.httpClient = httpClient;
    this.httpPost = httpPost;
    this.task = null;
    this.isPolling = false;

    this.health = {
      status: 'IDLE',
      cronSchedule: process.env.POLL_CRON || '*/1 * * * *',
      startedAt: new Date().toISOString(),
      lastRunAt: null,
      lastDurationMs: 0,
      totalCycles: 0,
      totalPolled: 0,
      totalErrors: 0,
      totalRetries: 0,
      totalRateLimited: 0,
      lastResults: []
    };
  }

  /**
   * Scrapes, snapshots, evaluates, and optionally alerts for a single watch.
   *
   * @param {object} watch Watch record including `.rule`
   * @returns {Promise<object>}
   */
  async pollWatch(watch) {
    try {
      const fetchResult = await this.rateLimiter.fetchHtml(watch.url, {
        httpClient: this.httpClient
      });

      this.health.totalRetries += fetchResult.retries || 0;
      this.health.totalRateLimited += fetchResult.rateLimitedCount || 0;

      const extracted = extractProductData({
        html: fetchResult.html,
        url: watch.url,
        selectorConfig: watch.selectorConfig
      });

      const snapshot = await this.prisma.priceSnapshot.create({
        data: {
          watchId: watch.id,
          title: extracted.title,
          price: extracted.price,
          inStock: extracted.inStock,
          seller: extracted.seller
        }
      });

      const previousState = {
        previousPrice: watch.currentPrice ?? watch.baselinePrice,
        wasOutOfStock: watch.lastCheckedAt != null && !watch.inStock
      };

      const updatedWatch = await this.prisma.watch.update({
        where: { id: watch.id },
        data: {
          currentPrice: extracted.price,
          inStock: extracted.inStock,
          seller: extracted.seller,
          lastCheckedAt: new Date(),
          lastError: null,
          consecutiveFailures: 0,
          status: watch.status === 'ERROR' ? 'ACTIVE' : watch.status
        },
        include: { rule: true }
      });

      const evalResult = evaluateRule(extracted, updatedWatch, updatedWatch.rule, previousState);
      let alertLog = null;

      if (evalResult.matched) {
        alertLog = await dispatchAlert({
          prismaClient: this.prisma,
          watch: updatedWatch,
          snapshot,
          rule: updatedWatch.rule,
          evalResult,
          httpPost: this.httpPost
        });
      }

      this.health.totalPolled += 1;
      return {
        watchId: watch.id,
        productName: updatedWatch.productName,
        adapter: extracted.adapter,
        retries: fetchResult.retries || 0,
        rateLimitedCount: fetchResult.rateLimitedCount || 0,
        snapshot,
        evaluation: evalResult,
        alertLog
      };
    } catch (error) {
      this.health.totalErrors += 1;
      this.health.totalRetries += error.retries || 0;
      this.health.totalRateLimited += error.rateLimitedCount || 0;

      const nextFailures = (watch.consecutiveFailures || 0) + 1;
      await this.prisma.watch.update({
        where: { id: watch.id },
        data: {
          lastCheckedAt: new Date(),
          lastError: error.message,
          consecutiveFailures: nextFailures,
          status: nextFailures >= 3 ? 'ERROR' : watch.status
        }
      });

      return {
        watchId: watch.id,
        productName: watch.productName,
        error: error.message
      };
    }
  }

  /**
   * Polls a single watch by ID on demand.
   *
   * @param {number} watchId
   * @returns {Promise<object>}
   */
  async pollWatchById(watchId) {
    const watch = await this.prisma.watch.findUnique({
      where: { id: watchId },
      include: { rule: true }
    });

    if (!watch) {
      const err = new Error(`Watch ${watchId} not found`);
      err.status = 404;
      throw err;
    }

    return this.pollWatch(watch);
  }

  /**
   * Runs one full polling cycle across all ACTIVE watches.
   *
   * @returns {Promise<object>}
   */
  async runCycle() {
    if (this.isPolling) {
      return { skipped: true, reason: 'Cycle already in progress' };
    }

    this.isPolling = true;
    this.health.status = 'POLLING';
    const startMs = Date.now();

    try {
      const activeWatches = await this.prisma.watch.findMany({
        where: { status: 'ACTIVE' },
        include: { rule: true },
        orderBy: { id: 'asc' }
      });

      const results = [];
      for (const watch of activeWatches) {
        const result = await this.pollWatch(watch);
        results.push(result);
      }

      this.health.lastRunAt = new Date().toISOString();
      this.health.lastDurationMs = Date.now() - startMs;
      this.health.totalCycles += 1;
      this.health.lastResults = results;
      this.health.status = 'HEALTHY';

      return {
        skipped: false,
        polledCount: activeWatches.length,
        durationMs: this.health.lastDurationMs,
        results
      };
    } finally {
      this.isPolling = false;
      if (this.health.status === 'POLLING') {
        this.health.status = 'HEALTHY';
      }
    }
  }

  /**
   * Starts the background node-cron polling loop.
   * @param {string} [cronExpr]
   */
  start(cronExpr = this.health.cronSchedule) {
    if (this.task) {
      return;
    }
    this.health.cronSchedule = cronExpr;
    this.health.status = 'HEALTHY';
    this.task = cron.schedule(cronExpr, () => {
      this.runCycle().catch((err) => {
        console.error('[ScraperWorker] Scheduled cycle error:', err.message);
      });
    });
  }

  /**
   * Stops the background cron schedule cleanly.
   */
  stop() {
    if (this.task) {
      this.task.stop();
      this.task = null;
    }
    this.health.status = 'STOPPED';
  }

  /**
   * Returns a snapshot of worker health telemetry.
   */
  getHealth() {
    return {
      ...this.health,
      isPolling: this.isPolling
    };
  }
}

const defaultWorker = new ScraperWorker();

module.exports = {
  ScraperWorker,
  defaultWorker
};
