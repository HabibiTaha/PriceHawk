# PriceHawk Final Report

Project Title: PriceHawk: Automated Multi-Source Price & Inventory Monitoring System  
Course: CPSC 3720  
Team Members: Abdurahman Hassan, Taha Gillani, Zain Naeem  
Submission Date: December 7, 2026

---

## 1. Summary

PriceHawk is a price and inventory monitoring web app designed to replace manual page refreshing and noisy browser extensions. Following the service-oriented structure from Sommerville Ch. 18 and dependability practices from Ch. 14, we separated the React 19 and Chart.js frontend, the Express and Prisma/SQLite API, the `node-cron` scraping worker, the rule evaluation logic, and the Discord webhook notifier.

Users can add, edit, pause, resume, delete, and manually check product URLs from the Tracked Products view while inspecting price history on Chart.js graphs with a target ceiling line. Incoming HTML pages are parsed through `JsonLdAdapter`, `HtmlAdapter`, or `MockAdapter`, then checked against compound rules covering stock availability, excluded keywords (`Refurbished`, `Open Box`, `Used`), target price caps, and minimum discount percentages. Per-domain request delays, HTTP `429` backoff retries, and `AlertLog` cooldown checks prevent rate-limit blocks and repeat Discord spam.

---

## 2. Process Reflection

Early on we saw that live retail websites frequently block automated scrapers with TLS fingerprinting and CAPTCHAs, both of which were outside our project scope. Rather than relying on unpredictable external pages for testing and our class demo, we built a local mock storefront (`/mock-store/products/:slug`) serving standard HTML and Schema.org JSON-LD. That kept the scraping pipeline realistic while making tests and live demos dependable.

We also narrowed notifications down to Discord Incoming Webhooks instead of splitting time across Slack, SMTP email relays, and WhatsApp approvals. Focusing on one channel let us finish rich Discord embeds, retry backoff, cooldown suppression, and dry-run logging cleanly before the deadline. Defining the Prisma schema (`Watch`, `Rule`, `PriceSnapshot`, `AlertLog`) upfront also allowed API routes, tests, and React components to come together without rework.

---

## 3. Team Collaboration Reflection

Breaking the codebase into focused modules (`adapters/`, `services/`, `worker/`, `routes/`, and `frontend/src/components/`) kept merge conflicts low and let us work in parallel:

- Backend API, database schema, `node-cron` polling loop, and rate-limiter backoff logic.
- JSON-LD and Cheerio adapters, price and stock normalization, compound rule evaluation, Discord notifier, and the Jest/Supertest test suite.
- React 19 dashboard, Chart.js graphs, Test Storefront controls, UI mockups, documentation, and presentation slides.

Sharing one ESLint configuration (`eslint.config.mjs`) and unified `npm run dev` and `npm test` scripts kept formatting and verification consistent across everyone's local environment.

---

## 4. Lessons Learned

Building an in-process mock storefront proved essential for automated testing because tests against third-party websites break whenever external DOM markup changes or rate limits trigger. Returning explicit rejection reasons from the rule engine (such as naming which excluded keyword matched) also made unit tests and UI feedback much easier to follow. Finally, running integration tests inside a proxied shell uncovered a real edge case where Axios routed `localhost` and `127.0.0.1` traffic through `http_proxy` unless `proxy: false` was set for loopback addresses.

---

## 5. Future Improvements

- Get PriceHawk working reliably with live real-time retail sites using authorized feeds or bot-mitigation workarounds such as headless browser rendering.
- Add Slack webhook, SMTP email, and mobile push notification channels behind a shared interface in `notifier.js`.
- Move Prisma from SQLite to PostgreSQL and run `scraperWorker.js` as a separate queue-backed worker (such as Redis/BullMQ) for higher polling volume.
- Add user authentication and saved rule presets.
