# PriceHawk Final Report (CPSC 3720)

Project Title: PriceHawk: Automated Multi-Source Price & Inventory Monitoring System  
Team Members: Abdurahman Hassan, Taha Gillani, Zain Naeem  
Submission Date: December 7, 2026

---

## 1. Summary

PriceHawk is a full-stack price and inventory monitoring web application built around service-oriented design (Sommerville Ch. 18) and software dependability patterns (Sommerville Ch. 14). The system separates a React 19 and Chart.js web dashboard, an Express REST API backed by SQLite and Prisma, a `node-cron` background polling worker with modular HTML and JSON-LD adapters, a compound rule evaluator, and a Discord webhook notifier.

### Core Implemented Features
1. **Product Tracking and Price History:** Full CRUD management to add, edit, pause, resume, delete, and manually check product URLs, paired with Chart.js price history graphs showing a dashed target price threshold and hover availability details.
2. **Modular Extraction Layer:** Routes pages through `JsonLdAdapter` (Schema.org `application/ld+json`), `HtmlAdapter` (configurable CSS selectors with Cheerio), and `MockAdapter` for the local test storefront.
3. **Compound Rule Evaluation:** Checks stock availability, case-insensitive excluded keywords (`Refurbished`, `Open Box`, `Used`), target price ceilings, and minimum percentage discounts together, returning explicit reasons whenever a listing is rejected.
4. **Resilience and Spam Prevention:** Enforces per-domain request delays with random jitter, HTTP `429` `Retry-After` backoff retries, and cooldown gating via `AlertLog` so the same drop does not repeatedly ping Discord.

---

## 2. Process Reflection

We followed an incremental engineering process matched to the course milestones:

1. **Scope Calibration:** Live retail sites regularly block automated scrapers with TLS fingerprinting and CAPTCHAs, both of which were explicitly out of scope. Instead of relying on fragile external pages for tests and grading demos, we built a standards-compliant local storefront (`/mock-store/products/:slug`) serving real HTML and JSON-LD. This kept the scraper pipeline authentic while making tests and demos repeatable.
2. **Channel Focus:** Rather than splitting time across Slack, SMTP servers, and WhatsApp API approvals, we focused on Discord Incoming Webhooks with formatted embeds, retry backoff, cooldown tracking, and dry-run logging when no webhook URL is supplied.
3. **Schema-First Development:** Defining the Prisma models (`Watch`, `Rule`, `PriceSnapshot`, `AlertLog`) early allowed API routes, the scraper worker, Jest tests, and React components to be built in parallel against a stable data contract.

---

## 3. Team Collaboration Reflection

Splitting the project by module (`adapters/`, `services/`, `worker/`, `routes/`, and `frontend/src/components/`) reduced merge conflicts and kept each area easy to test on its own.

- **Backend API, Prisma, and Worker:** Database schema, Express CRUD routes, `node-cron` polling loop, and per-domain rate limiting/backoff.
- **Adapters, Rule Engine, and Testing:** JSON-LD and Cheerio HTML adapters, price and stock normalization, compound rule logic, Discord webhook retries, and Jest/Supertest coverage.
- **Frontend UI and Documentation:** React 19 dashboard, Chart.js price charts, Test Storefront controls, SVG wireframes, design/test docs, and presentation slides.

Sharing one root ESLint config (`eslint.config.mjs`) and unified `npm run dev` / `npm test` scripts kept formatting and verification consistent across the group.

---

## 4. Lessons Learned

1. **Deterministic Test Targets Matter:** Automated tests against live third-party websites break whenever external markup changes or rate limits kick in. Serving our own JSON-LD/HTML storefront in tests gave us end-to-end HTTP verification without external flakiness.
2. **Readable Rejection Reasons Help Debugging:** Returning plain explanations for failed rules (such as which excluded keyword matched) made both unit tests and live UI troubleshooting much clearer.
3. **Environment Proxy Edge Cases:** Testing locally inside a proxied environment revealed that Axios routed `localhost` and `127.0.0.1` traffic through `http_proxy` unless `proxy: false` was set for loopback addresses. Catching that in the integration suite prevented a demo failure.

---

## 5. Future Improvements

- Extend scraping support to live real-time retail sites using authorized APIs or bot-mitigation workarounds (such as headless browser rendering or partner feeds).
- Add Slack webhook, SMTP email, and mobile push adapters behind a common notification interface in `notifier.js`.
- Switch Prisma from SQLite to PostgreSQL and run `scraperWorker.js` as a separate queue-backed worker (e.g., Redis/BullMQ) for higher polling volume.
- Add user authentication and per-user saved rule presets.
