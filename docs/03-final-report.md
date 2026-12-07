# PriceHawk — Final Comprehensive Report (CPSC 3720)

**Project Title:** PriceHawk: Automated Multi-Source Price & Inventory Monitoring System  
**Team Members:** Abdurahman Hassan • Taha Gillani • Zain Naeem  
**Submission Date:** December 7, 2026 (Week 13)

---

## 1. Executive Summary

PriceHawk is a service-oriented price and inventory monitoring web application designed to eliminate manual store-page refreshing and noisy false-positive alerts. Grounded in Ian Sommerville’s *Software Engineering* principles—specifically **Software Reliability & Dependability** (Ch. 14) and **Service-Oriented / Distributed Architecture** (Ch. 18)—the system decouples a React 19 + Chart.js dashboard, an Express REST API backed by SQLite/Prisma, a `node-cron` background polling worker with modular HTML/JSON-LD adapters, a compound boolean rule evaluation engine, and a cooldown-aware Discord webhook dispatcher.

### Implemented Core Features
1. **Watch Management & Historical Analytics:** Full CRUD dashboard to add, edit, pause/resume, delete, and manually trigger watches, paired with Chart.js time-series price trend graphs displaying target price ceiling overlays and hover availability details.
2. **Modular Extraction Layer:** Routes targets across Schema.org JSON-LD (`JsonLdAdapter`), configurable CSS selectors (`HtmlAdapter`), and a built-in Mock Storefront (`MockAdapter`).
3. **Compound Rule Evaluation Engine:** Evaluates stock status, case-insensitive negative keyword exclusions (`"Refurbished"`, `"Open Box"`, `"Used"`), target price ceilings, and minimum percentage drops using logical AND, returning explicit human-readable reasons.
4. **Fault-Tolerant Scraping & Discord Delivery:** Enforces per-domain request spacing, randomized polling jitter, HTTP `429` `Retry-After` exponential backoff, and per-watch alert cooldown deduplication.

---

## 2. Process Reflection

We followed an iterative, architecture-first workflow aligned with CPSC 3720 milestones:
1. **Requirements & Scope Calibration:** During scoping, we recognized that live anti-bot/CAPTCHA defenses on major retail sites are explicitly out of scope and pose a high risk to deterministic integration testing and live classroom demonstrations. Introducing a standards-compliant **Mock Storefront** (`/mock-store/products/:slug`) alongside real JSON-LD/HTML adapters kept the extraction pipeline authentic while guaranteeing 100% reproducible demos.
2. **Scope Simplification for Dependability:** Rather than splitting engineering effort across multiple fragile alert integrations (WhatsApp API approvals, SMTP relays, Slack), we focused exclusively on **Discord Incoming Webhooks** with rich embeds, exponential backoff retries, dry-run logging, and one-click webhook testing.
3. **Contract-First Data Modeling:** Defining the Prisma relational schema (`Watch`, `Rule`, `PriceSnapshot`, `AlertLog`) early allowed frontend UI work, backend route handlers, and Jest tests to progress cleanly against a shared contract.

---

## 3. Team Collaboration Reflection

- **Role Ownership & Modularity:** Separating the codebase into clear service boundaries (`adapters/`, `services/`, `worker/`, `routes/`, and `frontend/src/components/`) minimized merge conflicts and enabled parallel development across Abdurahman Hassan, Taha Gillani, and Zain Naeem.
- **Suggested/Actual Work Split:**
  - **Backend API, Prisma & Worker Infrastructure:** Schema design, Express CRUD routes, `node-cron` polling loop, and rate limiter/backoff resilience.
  - **Rule Engine, Adapters & QA:** JSON-LD/Cheerio adapters, price normalization, compound boolean evaluator, Discord webhook dispatcher, and Jest/Supertest suite.
  - **Frontend Dashboard & Documentation:** React 19 + Vite UI, Chart.js analytics, Demo Simulator, SVG mockups, and CPSC 3720 design/test reports.
- **Communication & Integration:** Using shared ESLint rules (`eslint.config.mjs`) and a single root `npm run dev` / `npm test` workflow ensured every team member verified changes identically before committing.

---

## 4. Lessons Learned

1. **Deterministic Test Targets Are Essential:** Scraping tests against external websites are inherently flaky due to network latency, DOM updates, and rate limits. Building an in-process HTTP mock storefront rendered with real HTML and `application/ld+json` gave our Supertest suite full end-to-end realism with zero external flakiness.
2. **Explainable Rule Rejection Improves UX:** Initially, failed rule evaluations simply returned `false`. Adding structured rejection reasons (`"Matched excluded keyword: Refurbished"`) turned debugging and live demos into an intuitive user experience.
3. **Tooling Early Prevents Integration Drift:** Configuring ESLint for both CommonJS backend code and React 19 JSX frontend code caught unused imports and module-resolution mismatches early.

---

## 5. Future Improvements

- **Multi-Channel Expansion:** Extend `notifier.js` behind a channel strategy interface to support Slack webhooks, SMTP email (Nodemailer), and WhatsApp/SMS notifications.
- **PostgreSQL & Dedicated Worker Process:** Swap Prisma's SQLite datasource to PostgreSQL (`DATABASE_URL`) and run `scraperWorker.js` in a standalone container/queue worker (e.g., BullMQ + Redis) for horizontal scaling.
- **Dedicated Retailer Adapter Registry:** Add specialized adapters and RSS/sitemap feed ingestion for additional public storefronts.
- **Authentication & Multi-User Workspaces:** Add user accounts, per-user watch quotas, and encrypted webhook secret storage.
