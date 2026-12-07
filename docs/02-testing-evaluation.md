# PriceHawk — Testing & Evaluation Report (CPSC 3720)

**Authors:** Abdurahman Hassan, Taha Gillani, Zain Naeem  
**Rubric Weight:** 5% (Test Cases, Unit & Integration Tests, Bug Tracking & Resolution, Evaluation)

---

## 1. Test Strategy & Executed Results

Automated testing uses **Jest** and **Supertest** (`npm run test:coverage`) alongside **ESLint** (`npm run lint`) and **Vite production bundling** (`npm run build`).

### Latest Observed Verification Run
- **Jest Test Suites:** `5 passed, 5 total` (`24 passed, 24 total` tests, `0` skipped)
- **Statement / Line Coverage (`src/services`):** `86.95%` statements / `86.27%` lines / `100%` functions
- **Statement / Line Coverage (`src/adapters`):** `83.15%` statements / `88.23%` lines
- **Overall Backend Coverage:** `72.42%` statements / `72.67%` lines
- **ESLint (`backend/src`, `backend/tests`, `frontend/src`):** `0` errors, `0` warnings
- **Frontend Production Build (`vite build`):** Passed (`1601` modules transformed, built in `2.37s`)

---

## 2. Formal Test Case Matrix

| ID | Category | Scenario / Input | Expected Outcome | Result |
| :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Unit (`priceNormalizer`) | `parsePrice("$1,299.99")`, `"  CAD 549.00 "`, `"549,99"` | Returns `1299.99`, `549`, `549.99` | **PASS** |
| **TC-02** | Unit (`priceNormalizer`) | `parsePrice("Free")`, `""`, `-10`, `null` | Returns `null` safely without throwing | **PASS** |
| **TC-03** | Unit (`priceNormalizer`) | `calculateDropPercent(599.99, 529.99)` vs price increase | Returns `11.67` on drop; `0` on increase/zero baseline | **PASS** |
| **TC-04** | Unit (`priceNormalizer`) | `normalizeStock` on Schema.org URLs & retail labels | Maps `InStock`/`Add to Cart` → `true`; `OutOfStock`/`Sold Out` → `false` | **PASS** |
| **TC-05** | Unit (`ruleEngine`) | Price `$519.99 <= $549.99`, drop `>= 10%`, In Stock, clean title | `matched: true`, empty `reasons` | **PASS** |
| **TC-06** | Unit (`ruleEngine`) | Price `$449.99` with title containing `"refurbished"` | `matched: false`, reason cites excluded keyword | **PASS** |
| **TC-07** | Unit (`ruleEngine`) | Price `$499.99` with `inStock: false` & `requireInStock: true` | `matched: false`, reason cites out-of-stock | **PASS** |
| **TC-08** | Unit (`ruleEngine`) | Price `$549.00` (drop `8.5% < 10%` required) | `matched: false`, reason cites minimum drop threshold | **PASS** |
| **TC-09** | Unit (`ruleEngine`) | Restock-only rule (`targetPrice: null`, `requireInStock: true`) | `matched: true` when item is in stock | **PASS** |
| **TC-10** | Unit (`adapters`) | Schema.org `@graph` JSON-LD HTML block | Extracts title, float price, stock boolean, and seller | **PASS** |
| **TC-11** | Unit (`adapters`) | Custom CSS selectors via `HtmlAdapter` | Extracts title, price, stock, and seller via selectors | **PASS** |
| **TC-12** | Unit (`adapters`) | Page lacking recognizable price markup | Throws descriptive error for worker error tracking | **PASS** |
| **TC-13** | Unit (`notifier`) | Discord `429` (`retry_after: 0.01`) followed by `204` | `sendWebhookWithRetry` retries once and succeeds | **PASS** |
| **TC-14** | Unit (`notifier`) | Alert triggered with no Discord webhook URL configured | Records `DRY_RUN` in `AlertLog` without failing | **PASS** |
| **TC-15** | Unit (`notifier`) | Non-retryable HTTP `400` from Discord webhook | Records `FAILED` with `errorDetail` | **PASS** |
| **TC-16** | Integration (E2E) | Watch created -> `"Refurbished"` trap (`$479.99`) -> genuine drop (`$519.99`) + HTTP `429` -> re-poll inside 30m cooldown | Trap blocked; `429` retried & succeeded; Discord called once (`SENT`); repeat poll logged `SKIPPED_COOLDOWN`; CRUD/status/health routes return `200` | **PASS** |

---

## 3. Bug Tracking & Resolution Log

| Bug ID | Component | Symptom Observed | Root Cause | Resolution & Verification |
| :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | Tooling / ESLint (`eslint.config.js`) | ESLint reported 22 `no-unused-vars` false-positive warnings on JSX components (`<WorkerHealthBar />`, `<Line />`) and Node emitted `MODULE_TYPELESS_PACKAGE_JSON`. | ESLint 9 flat config lacked `eslint-plugin-react` (`react/jsx-uses-vars`) and used `.js` instead of `.mjs`. | Installed `eslint-plugin-react`, enabled `react/jsx-uses-vars: 'error'`, and renamed config to `eslint.config.mjs`. Re-ran `npm run lint` → `0` errors, `0` warnings. |
| **BUG-02** | Rule Engine / Cooldown Demo | Running the Demo Simulator without a live Discord webhook URL would either fail or bypass cooldown deduplication checks. | Cooldown query initially only checked `status = 'SENT'`. | Updated `notifier.isInCooldown()` to check `status IN ('SENT', 'DRY_RUN')` so dry-run demos also accurately demonstrate `SKIPPED_COOLDOWN` suppression. Verified via unit & integration tests. |
| **BUG-03** | Mock Storefront (`mockStore.js`) | HTML rendering of titles containing `&` or `"` could break JSON-LD or HTML attribute parsing. | Unescaped product title strings injected directly into HTML attributes. | Added `escapeHtml()` helper for HTML text/attributes while keeping JSON-LD serialized cleanly via `JSON.stringify()`. |
| **BUG-04** | Rate Limiter (`rateLimiter.js`) | Polling `http://localhost:4000/mock-store/...` or `127.0.0.1` returned HTTP `400` in environments with `http_proxy` set. | Axios routed loopback requests through the system HTTP proxy instead of connecting directly. | Added loopback hostname detection (`localhost`, `127.0.0.1`, `::1`) passing `{ proxy: false }` to Axios; integration test passes deterministically. |

---

## 4. Functional & Usability Evaluation

- **Parser Accuracy:** Tested against Schema.org `@graph` payloads, direct JSON-LD `Product` objects, custom CSS selector markup, European decimal formats, and the live Mock Storefront HTML endpoint (`100%` pass rate across test fixtures).
- **Resilience Under Failure:** Verified HTTP `429` recovery in both `RateLimiter` (mock store `simulate429Count=1` integration test) and `DiscordNotifier` (`sendWebhookWithRetry` unit test), plus consecutive failure tracking on watches.
- **Usability Review:** Responsive layout tested across desktop and narrower viewports (`media (max-width: 960px)` / `600px`), with immediate status banners explaining *why* a rule matched or was rejected so users never wonder why an alert did or did not fire.
