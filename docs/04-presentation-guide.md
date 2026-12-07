# PriceHawk Presentation and Demo Guide (CPSC 3720)

Format: 12 to 15 minutes total, minimum 3 minutes per member (Abdurahman Hassan, Taha Gillani, Zain Naeem)  
Google Slides Deck: https://docs.google.com/presentation/d/1eEPxt63WtOtyxoKBCDINLFvoE-UYXE11YGguZgUu2ps/edit  
Full Speaker Script: [05-presentation-script.md](./05-presentation-script.md)

---

## 1. Slide Structure (Mapped to CPSC 3720 Rubric)

- Title Slide: `PriceHawk`
- Slide 2 — `1. Project Overview` (with live dashboard preview)
- Slide 3 — `2. Problem Statement & Requirements`
- Slide 4 — `3. System Design — Architecture` (Architecture diagram)
- Slide 5 — `3. System Design — UML Use Case & Class` (Use Case & Class diagrams)
- Slide 6 — `3. System Design — Sequence & Data Model` (Sequence & Prisma ER diagrams)
- Slide 7 — `4. Demo of Working Prototype` (4 demo steps + dashboard preview)
- Slide 8 — `5. Challenges and Solutions`
- Slide 9 — `6. Testing Summary`
- Slide 10 — `7. Future Work` (including live real-time sites & bot workaround)

---

## 2. Team Speaking Split (~13.5 Minutes Total)

### Speaker 1: Abdurahman Hassan (~4.5 min) — Sections 1 to 3
- Cover **1. Project Overview**, **2. Problem Statement & Requirements** (functional, reliability, and out-of-scope boundaries), and **3. System Design** (4-layer architecture, UML classes/sequence flow, and Prisma relational schema).

### Speaker 2: Taha Gillani (~4.5 min) — Section 4 (Live Prototype Demo)
- Demo `http://localhost:5173/` side-by-side with Discord:
  1. On **Tracked Products**, inspect the RTX 4070 Super price history chart and **Edit Rule** settings, then click **Test Discord Alert**.
  2. Open **Test Storefront** and click **Simulate Refurbished Listing** (`$489.99`) to show the exclusion filter blocking the false positive.
  3. Click **Simulate Price Drop** (`$519.99`) to trigger a live Discord embed and watch the Chart.js curve update below the dashed red target line.
  4. Click **Check Price** again on **Tracked Products** to show `Cooldown` suppression in **Alert History**, then trigger **Simulate Restock** (`$169.00`) and **Simulate Rate Limit** (`HTTP 429` retry recovery).

### Speaker 3: Zain Naeem (~4.5 min) — Sections 5 to 7
- Cover **5. Challenges and Solutions** (anti-bot walls, alert fatigue, HTTP 429s and loopback proxy fix), **6. Testing Summary** (`24/24` Jest tests, `87.1%` core services coverage, `0` ESLint errors), and **7. Future Work**.

---

## 3. Pre-Demo Checklist (10 Minutes Before Class)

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
