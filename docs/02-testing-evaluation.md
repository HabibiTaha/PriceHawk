# PriceHawk Testing and Evaluation Report

Course: CPSC 3720  
Team: Abdurahman Hassan, Taha Gillani, Zain Naeem

---

## 1. Test Strategy and Results

We tested the backend with Jest and Supertest (`npm run test:coverage`), checked code formatting and unused variables across both workspaces with ESLint (`npm run lint`), and verified the React frontend bundle with Vite (`npm run build`).

Results from the latest run:
- Jest test suites: 5 passed out of 5 (24 tests passed, 0 skipped)
- Core services coverage (`src/services`): 87.11% statements, 86.45% lines, 100% functions
- Adapters coverage (`src/adapters`): 83.15% statements, 88.23% lines
- Overall backend coverage: 72.53% statements, 72.78% lines
- ESLint (`backend/src`, `backend/tests`, `frontend/src`): 0 errors, 0 warnings
- Frontend build (`vite build`): passed (1602 modules transformed in 2.80s)

---

## 2. Test Case Matrix

| ID | Category | Scenario / Input | Expected Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| TC-01 | Unit (`priceNormalizer`) | `parsePrice("$1,299.99")`, `"  CAD 549.00 "`, `"549,99"` | Returns `1299.99`, `549`, `549.99` | PASS |
| TC-02 | Unit (`priceNormalizer`) | `parsePrice("Free")`, `""`, `-10`, `null` | Returns `null` without throwing | PASS |
| TC-03 | Unit (`priceNormalizer`) | `calculateDropPercent(599.99, 529.99)` vs price increase | Returns `11.67` on drop; `0` on increase or zero baseline | PASS |
| TC-04 | Unit (`priceNormalizer`) | `normalizeStock` on Schema.org URLs and store labels | Maps `InStock` / `Add to Cart` to `true`; `OutOfStock` / `Sold Out` to `false` | PASS |
| TC-05 | Unit (`ruleEngine`) | Price `$519.99 <= $549.99`, drop `>= 10%`, In Stock, clean title | `matched: true`, empty `reasons` | PASS |
| TC-06 | Unit (`ruleEngine`) | Price `$449.99` with title containing `"refurbished"` | `matched: false`, reason names excluded keyword | PASS |
| TC-07 | Unit (`ruleEngine`) | Price `$499.99` with `inStock: false` and `requireInStock: true` | `matched: false`, reason notes out of stock | PASS |
| TC-08 | Unit (`ruleEngine`) | Price `$549.00` (drop `8.5% < 10%` required) | `matched: false`, reason notes minimum drop threshold | PASS |
| TC-09 | Unit (`ruleEngine`) | Restock-only rule (`targetPrice: null`, `requireInStock: true`) | `matched: true` when item is in stock | PASS |
| TC-10 | Unit (`adapters`) | Schema.org `@graph` JSON-LD HTML block | Extracts title, numeric price, stock boolean, and seller | PASS |
| TC-11 | Unit (`adapters`) | Custom CSS selectors via `HtmlAdapter` | Extracts title, price, stock, and seller | PASS |
| TC-12 | Unit (`adapters`) | Page missing recognizable price markup | Throws descriptive error for worker error handling | PASS |
| TC-13 | Unit (`notifier`) | Discord `429` (`retry_after: 0.01`) followed by `204` | `sendWebhookWithRetry` retries once and succeeds | PASS |
| TC-14 | Unit (`notifier`) | Alert triggered with no Discord webhook URL set | Records `DRY_RUN` in `AlertLog` without failing | PASS |
| TC-15 | Unit (`notifier`) | Non-retryable HTTP `400` from Discord webhook | Records `FAILED` with `errorDetail` | PASS |
| TC-16 | Integration (E2E) | Watch created -> `"Refurbished"` trap (`$479.99`) -> genuine drop (`$519.99`) + HTTP `429` -> repeat poll inside 30m cooldown | Trap blocked; `429` retried and succeeded; mocked Discord webhook called once (`SENT`); repeat poll logged `SKIPPED_COOLDOWN`; CRUD, status, alerts, and health endpoints return `200` | PASS |

---

## 3. Bug Tracking and Resolution Log

| Bug ID | Area | Symptom | Cause | Fix and Verification |
| :--- | :--- | :--- | :--- | :--- |
| BUG-01 | ESLint config | ESLint raised 22 `no-unused-vars` false positives on JSX tags and Node warned about module type. | Flat config lacked `eslint-plugin-react` (`react/jsx-uses-vars`) and used `.js` instead of `.mjs`. | Added `eslint-plugin-react` and renamed config to `eslint.config.mjs`. `npm run lint` passes with 0 errors and 0 warnings. |
| BUG-02 | Cooldown check (`notifier.js`) | Testing without a live Discord webhook URL did not trigger cooldown suppression on repeat checks. | `isInCooldown()` only queried `status = 'SENT'`. | Updated `isInCooldown()` to check `status IN ('SENT', 'DRY_RUN')`. Verified in unit and integration tests. |
| BUG-03 | Mock storefront (`mockStore.js`) | Product titles containing `&` or `"` could break rendered HTML attributes. | Unescaped title strings were interpolated into HTML tags. | Added `escapeHtml()` for HTML rendering while keeping JSON-LD serialized via `JSON.stringify()`. |
| BUG-04 | Rate limiter (`rateLimiter.js`) | Polling `http://localhost:4000/mock-store/...` or `127.0.0.1` returned HTTP `400` when `http_proxy` was set in the environment. | Axios sent loopback requests through the system HTTP proxy instead of connecting directly. | Added loopback host detection (`localhost`, `127.0.0.1`, `::1`) to pass `proxy: false` to Axios. Integration suite passes. |

---

## 4. Functional and Usability Evaluation

We verified the extraction pipeline against Schema.org `@graph` JSON-LD blocks, custom CSS selector markup, European decimal formats, and the local `/mock-store` HTML pages, with all 24 automated tests passing. For failure handling, both `RateLimiter` (tested with `simulate429Count: 1` in the integration suite) and `notifier.js` (tested via `sendWebhookWithRetry`) recovered from HTTP `429` responses as expected, while consecutive fetch errors are tracked on each watch.

On the frontend, we checked the layout in a live browser at `1280x800` as well as smaller responsive breakpoints (`1080px` and `820px`) with zero console or network errors. Manual checks show toast notifications summarizing why a rule passed or failed, and Alert History records each dispatched or suppressed notification.
