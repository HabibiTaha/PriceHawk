# PriceHawk — In-Class Presentation & Live Demo Guide (CPSC 3720)

**Format:** 12–15 Minutes Total • **Minimum 3 Minutes Per Member** (Abdurahman Hassan, Taha Gillani, Zain Naeem)  
**Rubric Weight:** 5% (Organization 1%, Technical Explanation 1%, Demo Quality 1%, Individual Participation 1%, Delivery/Engagement/Timing 1%)

---

## 1. Team Speaking Split (~13.5 Minutes Total)

### Speaker 1: Abdurahman Hassan (~4.5 Minutes) — Overview, Problem & Architecture
- **1. Project Overview & 2. Problem Statement & Requirements (2.5 min):**
  - Why buyers waste time refreshing pages during flash sales/restocks, and why naive price trackers spam users on `"Refurbished"`/`"Open Box"` listings or 5-cent fluctuations.
  - Scope boundaries (monitoring + alerting vs. no checkout bots or CAPTCHA bypassing).
- **3. System Design (2 min):**
  - Walk through the Service-Oriented Architecture diagram and Relational ER Schema (`Watch`, `Rule`, `PriceSnapshot`, `AlertLog`) from `docs/01-design-documentation.md`.
  - Highlight Sommerville Ch. 18 (decoupled UI, API, worker, adapters) & Ch. 14 (rate limits, jitter, backoff, cooldowns).

### Speaker 2: Taha Gillani (~4.5 Minutes) — Live Prototype Demo
- **4. Demo of Working Prototype (4.5 min):**
  - Show the running dashboard (`http://localhost:5173`) and optionally open `http://localhost:4000/mock-store/products/gpu-rtx-4070` in a browser tab alongside Discord.
  - **Step A — Historical Analytics & Rule Config:** Click the RTX 4070 watch, show the Chart.js history + red target ceiling dashed line, and open **Rule** to show compound AND settings (`targetPrice <= $549.99`, `minDrop >= 8%`, exclude `Refurbished`, Discord webhook URL).
  - **Step B — Test Webhook:** Click **Test Discord Webhook** and show the live Discord embed (or `DRY_RUN` log).
  - **Step C — Negative Keyword Trap:** Click **1. "Refurbished" Trap ($489.99)** in the Demo Simulator -> show that even though `$489.99` is well below `$549.99`, the Rule Engine blocks the alert because of `"Refurbished"`.
  - **Step D — Genuine Drop & Discord Alert:** Click **2. Genuine Drop ($519.99)** -> show the live Discord notification popping up, `SENT` in Alert Logs, and the new green point below the red target line on Chart.js.
  - **Step E — Cooldown & Restock/429:** Click **Check Now** again -> show `SKIPPED_COOLDOWN` blocking duplicate spam. Click **3. Restock + Drop ($169.00)** and **4. HTTP 429 + Backoff Recovery** (point out retry counter incrementing in Worker Health).

### Speaker 3: Zain Naeem (~4.5 Minutes) — Challenges, Testing & Future Work
- **5. Challenges and Solutions (1.5 min):**
  - Anti-bot walls on retail sites -> solved via JSON-LD + CSS adapters plus an authentic Mock Storefront for deterministic testing & demos.
  - Duplicate alert fatigue & HTTP 429 bans -> solved via `AlertLog` cooldown window queries and per-domain jitter + `Retry-After` backoff.
- **6. Testing Summary (2 min):**
  - Summarize the Jest unit & Supertest integration test suite (`priceNormalizer`, `ruleEngine`, `adapters`, `notifier`, and end-to-end `priceDropAlert` flow) + ESLint verification from `docs/02-testing-evaluation.md`.
- **7. Future Work & Q&A Handoff (1 min):**
  - Multi-channel notifications (Slack, SMTP Email, WhatsApp), PostgreSQL + Redis/BullMQ worker scaling, and multi-user authentication.

---

## 2. Pre-Demo Checklist (10 Minutes Before Class)

1. Run `npm run prisma:push` and `npm run seed` (if database was modified) or click **Reset Prices** in the Demo Simulator.
2. Start PriceHawk with `npm run dev` from `C:\Users\Tahaw\Downloads\PriceHawk`.
3. Paste a live Discord channel Webhook URL into the RTX 4070 and Keychron Q1 watches (or set `DISCORD_WEBHOOK_URL` in `backend/.env` before starting) and have Discord open side-by-side.
4. **Peer Feedback Reminder (5% Individual Grade):** Each team member (Abdurahman, Taha, Zain) must individually submit all required anonymous Peer Feedback forms on Moodle before the deadline.
