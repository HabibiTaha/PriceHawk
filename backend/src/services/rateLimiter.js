const axios = require('axios');

/**
 * Per-domain rate limiter, randomized jitter generator, and exponential backoff
 * HTTP fetcher (Sommerville Ch. 14 dependability controls).
 */
class RateLimiter {
  constructor({
    minDelayMs = Number(process.env.REQUEST_DELAY_MS || 500),
    jitterMaxMs = Number(process.env.JITTER_MAX_MS || 300)
  } = {}) {
    this.minDelayMs = minDelayMs;
    this.jitterMaxMs = jitterMaxMs;
    this.lastRequestByDomain = new Map();
  }

  /**
   * Sleeps for the specified duration.
   * @param {number} ms
   * @returns {Promise<void>}
   */
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Computes randomized polling jitter in milliseconds.
   * @returns {number}
   */
  getJitterMs() {
    if (this.jitterMaxMs <= 0) return 0;
    return Math.floor(Math.random() * (this.jitterMaxMs + 1));
  }

  /**
   * Enforces per-domain cooldown plus randomized jitter before issuing a request.
   * @param {string} domain
   * @returns {Promise<number>} Actual milliseconds waited
   */
  async waitForDomain(domain) {
    const now = Date.now();
    const last = this.lastRequestByDomain.get(domain) || 0;
    const elapsed = now - last;
    const neededDelay = Math.max(0, this.minDelayMs - elapsed) + this.getJitterMs();

    if (neededDelay > 0) {
      await this.sleep(neededDelay);
    }

    this.lastRequestByDomain.set(domain, Date.now());
    return neededDelay;
  }

  /**
   * Computes backoff delay in ms for HTTP 429 or transient 5xx failures.
   * Respects numeric Retry-After headers when supplied.
   *
   * @param {number} attempt Zero-based retry attempt
   * @param {string|number|undefined} retryAfterHeader
   * @returns {number}
   */
  computeBackoffMs(attempt, retryAfterHeader) {
    const retrySeconds = Number.parseFloat(retryAfterHeader);
    if (Number.isFinite(retrySeconds) && retrySeconds > 0) {
      return Math.min(30000, Math.round(retrySeconds * 1000)) + this.getJitterMs();
    }
    const baseMs = 500 * Math.pow(2, attempt);
    return Math.min(16000, baseMs) + this.getJitterMs();
  }

  /**
   * Fetches an HTML document with per-domain throttling and exponential backoff
   * on HTTP 429 / 5xx / transient network errors.
   *
   * @param {string} url
   * @param {{ maxRetries?: number, timeoutMs?: number, httpClient?: Function }} [options]
   * @returns {Promise<{ html: string, status: number, retries: number, rateLimitedCount: number }>}
   */
  async fetchHtml(url, { maxRetries = 2, timeoutMs = 10000, httpClient = axios.get } = {}) {
    const parsedUrl = new URL(url);
    const domain = parsedUrl.hostname;
    const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(domain);
    let retries = 0;
    let rateLimitedCount = 0;

    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      await this.waitForDomain(domain);

      try {
        const response = await httpClient(url, {
          timeout: timeoutMs,
          ...(isLoopback ? { proxy: false } : {}),
          headers: {
            'User-Agent': 'PriceHawkMonitor/1.0 (+CPSC3720 Academic Project)',
            Accept: 'text/html,application/xhtml+xml,application/json',
            'Accept-Language': 'en-US,en;q=0.9'
          }
        });

        return {
          html: typeof response.data === 'string' ? response.data : JSON.stringify(response.data),
          status: response.status,
          retries,
          rateLimitedCount
        };
      } catch (error) {
        const status = error.response?.status;
        const isRetryable = status === 429 || (status >= 500 && status < 600) || !status;

        if (status === 429) {
          rateLimitedCount += 1;
        }

        if (!isRetryable || attempt === maxRetries) {
          error.retries = retries;
          error.rateLimitedCount = rateLimitedCount;
          throw error;
        }

        retries += 1;
        const backoffMs = this.computeBackoffMs(attempt, error.response?.headers?.['retry-after']);
        await this.sleep(backoffMs);
      }
    }

    throw new Error(`Unexpected retry termination for ${url}`);
  }
}

module.exports = {
  RateLimiter
};
