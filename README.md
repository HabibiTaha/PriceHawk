# PriceHawk: Automated Multi-Source Price & Inventory Monitoring System

**Course:** CPSC 3720 — Software Engineering  
**Team Members:** Abdurahman Hassan • Taha Gillani • Zain Naeem  
**Architecture Grounding:** Sommerville *Software Engineering* (Ch. 14 Dependability & Reliability, Ch. 18 Service-Oriented / Distributed Systems)

---

## Overview

PriceHawk is a full-stack, service-oriented price and inventory monitoring system. Users register product URLs with compound alert rules—target price ceilings, minimum percentage drops, negative keyword exclusions (e.g., `"Refurbished"`, `"Open Box"`), and restock triggers—and receive instant **Discord Webhook** notifications with cooldown deduplication and exponential backoff retries.

### Key Capabilities
- **Modular Site Adapters:** Supports Schema.org `application/ld+json` extraction, configurable CSS-selector HTML parsing (`cheerio`), and a built-in **Mock Storefront** for deterministic testing and live demonstrations.
- **Compound Rule Evaluation Engine:** Evaluates stock availability, excluded keywords, target price cap, and percentage drop thresholds with human-readable evaluation reasons.
- **Fault-Tolerant Polling Worker:** `node-cron` background worker enforcing per-domain rate limits, randomized polling jitter, HTTP `429` `Retry-After` handling, and exponential backoff.
- **Discord Webhook Dispatcher:** Sends rich Discord embed alerts, enforces per-watch cooldown windows to eliminate duplicate spam, and provides a one-click **Test Webhook** action plus dry-run logging when no live webhook URL is configured.
- **Interactive Dashboard:** React 19 + Vite UI featuring watch CRUD, a visual Rule Builder, Chart.js historical price charts, worker health telemetry, alert logs, and an integrated Demo Simulator.

---

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database & Seed Sample Data
```bash
npm run prisma:push
npm run seed
```

### 3. Configure Environment (Optional)
Create `backend/.env` (optional — sensible defaults work out of the box):
```env
PORT=4000
DATABASE_URL="file:./dev.db"
POLL_CRON="*/1 * * * *"
DISCORD_WEBHOOK_URL=""
```

### 4. Run Development Servers (API + Worker + Frontend)
```bash
npm run dev
```
- **Dashboard:** http://localhost:5173
- **Express API:** http://localhost:4000/api/health
- **Mock Storefront:** http://localhost:4000/mock-store/products/gpu-rtx-4070

### 5. Run Tests & Linter
```bash
npm test
npm run lint
npm run build
```

---

## Project Structure

- `docs/` — CPSC 3720 Design Documentation, UI Mockups, Testing & Evaluation Report, Final Report, Presentation Guide
- `backend/` — Express REST API, Prisma ORM (SQLite), Cheerio/JSON-LD adapters, Rule Engine, Discord Notifier, `node-cron` Worker, Jest + Supertest suite
- `frontend/` — React 19 + Vite + Chart.js monitoring dashboard
