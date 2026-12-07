# PriceHawk

Price and inventory monitoring web app built for **CPSC 3720 (Software Engineering)** by Abdurahman Hassan, Taha Gillani, and Zain Naeem.

PriceHawk polls tracked product URLs on a schedule, filters out false-positive listings (such as refurbished or out-of-stock items), tracks price history, and sends Discord webhook notifications when your rule conditions match.

## Features

- Product watch management (add, edit, pause, resume, delete, and manual price checks)
- Price history charts with target price threshold overlays (Chart.js)
- Compound alert rules combining target price caps, minimum discount percentages, stock status, and excluded keywords
- Modular scraping adapters for Schema.org JSON-LD, custom CSS selectors (Cheerio), and a built-in test storefront
- Per-domain rate limiting with jitter, HTTP 429 exponential backoff, and per-watch alert cooldowns
- Discord webhook embeds with one-click alert testing and an audit log

## Tech Stack

- **Frontend:** React 19, Vite, Chart.js
- **Backend:** Node.js, Express, Axios, Cheerio, node-cron
- **Database:** SQLite with Prisma ORM
- **Testing & Linting:** Jest, Supertest, ESLint

## Getting Started

1. Install dependencies from the repository root:

```bash
npm install
```

2. Create the SQLite database and seed sample products:

```bash
npm run prisma:push
npm run seed
```

3. Optional: create `backend/.env` if you want a default Discord webhook or custom port:

```env
PORT=4000
DATABASE_URL="file:./dev.db"
POLL_CRON="*/1 * * * *"
DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/..."
```

4. Start the backend API, cron worker, and Vite dev server:

```bash
npm run dev
```

- Dashboard: http://localhost:5173
- API health check: http://localhost:4000/api/health
- Test storefront product page: http://localhost:4000/mock-store/products/gpu-rtx-4070

## Testing & Linting

```bash
npm test
npm run lint
npm run build
```

## Repository Layout

```text
PriceHawk/
├── backend/       Express API, Prisma schema, adapters, rule engine, worker, Jest tests
├── frontend/      React 19 + Vite dashboard (Tracked Products, Alert History, Test Storefront)
└── docs/          Design documentation, mockups, test report, and final report (Markdown + DOCX)
```
