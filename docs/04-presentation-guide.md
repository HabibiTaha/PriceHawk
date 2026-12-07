# PriceHawk — In-Class Presentation & Live Demo Guide (CPSC 3720)

**Format:** 12–15 Minutes Total • **Minimum 3 Minutes Per Member** (Abdurahman Hassan, Taha Gillani, Zain Naeem)  
**Slide Deck:** https://docs.google.com/presentation/d/120cdDYFWfyBzLi65O7yJk20_zDwICgzkDfFXSQKXh1k/edit  
**Full Speaker Script:** [05-presentation-script.md](./05-presentation-script.md)  
**Rubric Weight:** 5% (Organization 1%, Technical Explanation 1%, Demo Quality 1%, Individual Participation 1%, Delivery/Engagement/Timing 1%)

---

## 1. Team Speaking Split (~13.5 Minutes Total)

### Speaker 1: Abdurahman Hassan (~4.5 Minutes) — Overview, Problem & Architecture
- **1. Project Overview & 2. Problem Statement & Requirements:**
  - Why buyers miss flash sales and restocks when manually refreshing product pages, and why naive price trackers spam users on `"Refurbished"`/`"Open Box"` listings or tiny price fluctuations.
  - Scope boundaries (monitoring and Discord alerting vs. out-of-scope checkout bots and CAPTCHA bypassing).
- **3. System Design:**
  - Walk through the Service-Oriented Architecture diagram and Relational ER Schema (`Watch`, `Rule`, `PriceSnapshot`, `AlertLog`) from `docs/01-design-documentation.md`.
  - Highlight Sommerville Ch. 18 (decoupled UI, API, cron worker, site adapters) and Ch. 14 (per-domain rate limits, jitter, backoff, cooldowns).

### Speaker 2: Taha Gillani (~4.5 Minutes) — Live Prototype Demo
- **4. Demo of Working Prototype:**
  - Show the running dashboard (`http://localhost:5173/`) side-by-side with your Discord channel.
  - **Step A — Historical Analytics & Rule Config:** On **Tracked Products**, select `NVIDIA GeForce RTX 4070 Super 12GB` to show the Chart.js price trend + dashed target line, and click **Edit Rule** to show target price (`$549.99`), minimum discount (`8%`), excluded keywords (`Refurbished`, `Open Box`, `Used`), and Discord webhook.
  - **Step B — Test Discord Alert:** Click **Test Discord Alert** at the bottom of the inspector and show the verification embed landing in Discord.
  - **Step C — Negative Keyword Filter:** Switch to **Test Storefront** → click **Simulate Refurbished Listing** (`$489.99`) → show that even though `$489.99` is below target, the Rule Engine blocks the alert because of `"Refurbished"`.
  - **Step D — Genuine Price Drop & Cooldown:** Click **Simulate Price Drop** (`$519.99`) → show the live Discord embed arriving, the new green point below the target line in **Tracked Products**, and the `Sent` entry in **Alert History**. Click **Check Price** again to demonstrate `Cooldown` suppression.
  - **Step E — Restock & Rate-Limit Recovery:** Click **Simulate Restock** on the Keychron keyboard and **Simulate Rate Limit** to show automatic HTTP `429` retry recovery.

### Speaker 3: Zain Naeem (~4.5 Minutes) — Challenges, Testing & Future Work
- **5. Challenges and Solutions:**
  - Anti-bot walls on retail sites -> solved via modular JSON-LD + CSS adapters plus a local Mock Storefront for deterministic testing and live demos.
  - Alert spam & HTTP `429` throttling -> solved via `AlertLog` cooldown window queries and per-domain jitter + `Retry-After` exponential backoff.
- **6. Testing Summary:**
  - Summarize the Jest unit & Supertest integration test suite (`5/5` suites, `24/24` passing tests across `priceNormalizer`, `ruleEngine`, `adapters`, `notifier`, and end-to-end `priceDropAlert`) plus ESLint and Vite build verification from `docs/02-testing-evaluation.md`.
- **7. Future Work & Q&A Handoff:**
  - Additional notification channels (Slack, SMTP Email, WhatsApp), PostgreSQL + dedicated Redis/BullMQ worker scaling, and multi-user authentication.

---

## 2. Pre-Demo Checklist (10 Minutes Before Class)

1. Reset the database cleanly so **Alert History** starts empty:
   ```powershell
   Remove-Item backend/prisma/dev.db; npm run prisma:push; npm run seed
   ```
2. Start PriceHawk with `npm run dev` from `C:\Users\Tahaw\Downloads\PriceHawk`.
3. Open `http://localhost:5173/` side-by-side with your Discord channel.
4. **Peer Feedback Reminder (5% Individual Grade):** Each team member (Abdurahman, Taha, Zain) must individually submit all required anonymous Peer Feedback forms on Moodle before the deadline.
