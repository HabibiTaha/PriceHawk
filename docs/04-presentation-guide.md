# PriceHawk Presentation and Demo Guide (CPSC 3720)

Format: 12 to 15 minutes total, minimum 3 minutes per member (Abdurahman Hassan, Taha Gillani, Zain Naeem)  
Google Slides Deck: https://docs.google.com/presentation/d/120cdDYFWfyBzLi65O7yJk20_zDwICgzkDfFXSQKXh1k/edit  
Full Speaker Script: [05-presentation-script.md](./05-presentation-script.md)

---

## 1. Team Speaking Split (~13.5 Minutes Total)

### Speaker 1: Abdurahman Hassan (~4.5 min) — Overview, Problem, and Architecture
- Cover the problem statement (manual page refreshing, missed restocks, noisy alerts on refurbished listings, lack of Discord automation) and clear scope boundaries (no checkout bots or CAPTCHA bypassing).
- Walk through the 4-layer architecture and Prisma relational schema (`Watch`, `Rule`, `PriceSnapshot`, `AlertLog`) from `docs/01-design-documentation.md`, referencing Sommerville Ch. 14 and Ch. 18.

### Speaker 2: Taha Gillani (~4.5 min) — Rule Filtering and Live Prototype Demo
- Explain compound rule evaluation, cooldown gating, and HTTP 429 exponential backoff.
- Demo `http://localhost:5173/` side-by-side with Discord:
  1. On **Tracked Products**, inspect the RTX 4070 Super price history chart and **Edit Rule** settings, then click **Test Discord Alert**.
  2. Open **Test Storefront** and click **Simulate Refurbished Listing** (`$489.99`) to show the exclusion filter blocking the false positive.
  3. Click **Simulate Price Drop** (`$519.99`) to trigger a live Discord embed and watch the Chart.js curve update below the dashed red target line.
  4. Click **Check Price** again on **Tracked Products** to show `Cooldown` suppression in **Alert History**, then trigger **Simulate Restock** (`$169.00`) and **Simulate Rate Limit** (`HTTP 429` retry recovery).

### Speaker 3: Zain Naeem (~4.5 min) — Challenges, Testing, and Future Work
- Discuss how the local Mock Storefront solved anti-bot test flakiness, how `AlertLog` cooldown checks prevent spam, and how loopback proxy handling was fixed during integration testing.
- Present Jest unit/integration test results, coverage, and ESLint/Vite build verification from `docs/02-testing-evaluation.md`.
- Wrap up with future work (additional notification channels, PostgreSQL + Redis/BullMQ workers, user accounts) and Q&A.

---

## 2. Pre-Demo Checklist (10 Minutes Before Class)

1. Reset SQLite so **Alert History** starts clean:
   ```powershell
   Remove-Item backend/prisma/dev.db; npm run prisma:push; npm run seed
   ```
2. Start PriceHawk from `C:\Users\Tahaw\Downloads\PriceHawk`:
   ```powershell
   npm run dev
   ```
3. Open `http://localhost:5173/` side-by-side with your Discord channel.
4. Peer Feedback Reminder (5% individual grade): Abdurahman, Taha, and Zain must each submit the required anonymous Peer Feedback forms on Moodle before the deadline.
