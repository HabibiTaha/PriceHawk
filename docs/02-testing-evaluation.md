# PriceHawk Testing and Evaluation Report

Course: CPSC 3720  
Team: Abdurahman Hassan, Taha Gillani, Zain Naeem

---

## 1. Test Strategy and Results

We tested the backend with Jest and Supertest (`npm run test:coverage`), checked code formatting and unused variables across both workspaces with ESLint (`npm run lint`), and verified the React frontend bundle with Vite (`npm run build`).

Results from the latest run:
- Jest test suites: 6 passed out of 6 (31 tests passed, 0 skipped)
- Core services coverage (`src/services`): 87.81% statements, 87.23% lines, 100% functions
- Adapters coverage (`src/adapters`): 84.61% statements, 89.36% lines, 100% functions
- Mock storefront coverage (`src/routes/mockStore.js`): 91.75% statements, 91.75% lines
- Overall backend coverage: 75.27% statements, 75.48% lines
- ESLint (`backend/src`, `backend/tests`, `frontend/src`): 0 errors, 0 warnings
- Frontend build (`vite build`): passed (1603 modules transformed in 3.79s)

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
| TC-09 | Unit (`ruleEngine`) | Restock-only rule & restock + drop transition summary | `matched: true`; generates event-specific restock/drop summaries instead of generic text | PASS |
| TC-10 | Unit (`adapters`) | Schema.org `@graph` JSON-LD & `ProductGroup` (`hasVariant`) markup | Extracts title, numeric price, stock boolean, and seller | PASS |
| TC-11 | Unit (`adapters`) | Custom CSS selectors via `HtmlAdapter` | Extracts title, price, stock, and seller | PASS |
| TC-12 | Unit (`adapters`) | Page missing recognizable price markup | Throws descriptive error for worker error handling | PASS |
| TC-13 | Unit (`notifier`) | Discord `429` (`retry_after: 0.01`) followed by `204` | `sendWebhookWithRetry` retries once and succeeds | PASS |
| TC-14 | Unit (`notifier`) | Alert triggered with no Discord webhook URL set | Records `DRY_RUN` in `AlertLog` without failing | PASS |
| TC-15 | Unit (`notifier`) | Non-retryable HTTP `400` from Discord webhook; `isInCooldown` exemption | Records `FAILED`; test alerts excluded from cooldown & `cooldownResetAt` respected | PASS |
| TC-16 | Integration (`mockStore`) | `/mock-store` index HTML, JSON-LD `</script>` escaping, `400`/`409` validation, custom CRUD, reset | Renders catalog HTML, escapes XSS safely, validates inputs, deletes custom items only | PASS |
| TC-17 | Integration (E2E) | Watch created -> `"Refurbished"` trap (`$479.99`) -> genuine drop (`$519.99`) + HTTP `429` -> cooldown -> `reset-cooldowns` -> re-alert | Trap blocked; `429` retried (`retries: 1`); Discord webhook sent twice around cooldown reset; CRUD & health return `200` | PASS |

---

## 3. Bug Tracking and Resolution Log

| Bug ID | Area | Symptom | Cause | Fix and Verification |
| :--- | :--- | :--- | :--- | :--- |
| BUG-01 | ESLint config | ESLint raised 22 `no-unused-vars` false positives on JSX tags and Node warned about module type. | Flat config lacked `eslint-plugin-react` (`react/jsx-uses-vars`) and used `.js` instead of `.mjs`. | Added `eslint-plugin-react` and renamed config to `eslint.config.mjs`. `npm run lint` passes with 0 errors and 0 warnings. |
| BUG-02 | Cooldown check (`notifier.js`) | Testing without a live Discord webhook URL did not trigger cooldown suppression on repeat checks. | `isInCooldown()` only queried `status = 'SENT'`. | Updated `isInCooldown()` to check `status IN ('SENT', 'DRY_RUN')`. Verified in unit and integration tests. |
| BUG-03 | Mock storefront (`mockStore.js`) | Product titles containing `&` or `"` could break rendered HTML attributes. | Unescaped title strings were interpolated into HTML tags. | Added `escapeHtml()` for HTML rendering while keeping JSON-LD serialized via `JSON.stringify()`. |
| BUG-04 | Rate limiter (`rateLimiter.js`) | Polling `http://localhost:4000/mock-store/...` or `127.0.0.1` returned HTTP `400` when `http_proxy` was set in the environment. | Axios sent loopback requests through the system HTTP proxy instead of connecting directly. | Added loopback host detection (`localhost`, `127.0.0.1`, `::1`) to pass `proxy: false` to Axios. Integration suite passes. |
| BUG-05 | Cooldown lock (`notifier.js`, `alerts.js`) | Sending a Test Discord Alert locked real price-drop alerts behind the 30m cooldown, and Reset Prices left demo cooldowns active. | `isInCooldown()` counted `Test Discord webhook` logs as real alerts and ignored reset timestamps. | Excluded test logs from `isInCooldown()`, added `POST /api/alerts/reset-cooldowns`, and cleared mock cooldowns on demo reset. |
| BUG-06 | Mock Storefront (`mockStore.js`, `DemoSimulator.jsx`) | `/mock-store` returned `404`, bad prices failed silently, and rate-limit tests during cooldown showed red error toasts. | Missing index route, permissive `typeof price === 'number'` checks, and error toast styling on cooldowns. | Added `/mock-store` index, strict `400`/`409` validation, `</script>` JSON-LD escaping, custom CRUD, and amber/info toast separation. |

---

## 4. Functional and Usability Evaluation

We verified the extraction pipeline against Schema.org `@graph` JSON-LD blocks, `ProductGroup` variant offers, custom CSS selector markup, European decimal formats, and the local `/mock-store` HTML pages, with all 31 automated tests passing across 6 suites. For failure handling, both `RateLimiter` (tested with `simulate429Count: 1` in the integration suite) and `notifier.js` (tested via `sendWebhookWithRetry`) recovered from HTTP `429` responses as expected, while consecutive fetch errors are tracked on each watch.

On the frontend, we checked the layout in a live browser at `1280x800` as well as smaller responsive breakpoints (`1080px` and `820px`) with zero console or network errors. Adding or editing a watch automatically calculates Minimum Discount percentage from Target Price, and Test Storefront actions dynamically scale below the active rule target while logging clear event summaries in Discord embeds and Alert History.
