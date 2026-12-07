# PriceHawk Presentation Script (13.5 Minutes)

Google Slides Deck: https://docs.google.com/presentation/d/1eEPxt63WtOtyxoKBCDINLFvoE-UYXE11YGguZgUu2ps/edit  
Speakers: Abdurahman Hassan (~4.5 min), Taha Gillani (~4.5 min), Zain Naeem (~4.5 min)

---

## Speaker 1: Abdurahman Hassan (~4.5 Minutes)

### Title Slide (`0:00 - 0:25`)
> "Hi everyone, we're Abdurahman, Taha, and Zain, and our CPSC 3720 project is PriceHawk, an automated price and inventory monitor built to stop manual refreshing and catch real deals on Discord."

### Slide 2 — 1. Project Overview (`0:25 - 1:15`)
> "At a high level, PriceHawk does three things: Track, Filter, and Alert. Users add product URLs on a React and Chart.js dashboard, a scheduled worker checks prices and stock in the background, compound rules filter out false positives, and matching deals trigger an instant Discord embed with cooldown protection."

### Slide 3 — 2. Problem Statement & Requirements (`1:15 - 2:30`)
> "Buying high-demand hardware like GPUs or keyboards online comes with three problems: refreshing pages manually misses brief restocks, basic price trackers spam you on refurbished or open-box listings, and browser extensions lack instant Discord automation.
>
> To address that, our functional requirements cover watch CRUD, Chart.js price history, compound price/stock/keyword rules, and Discord embeds. Non-functionally, we enforce per-domain rate limits, HTTP 429 retry backoff, and alert cooldowns. Out-of-scope boundaries stay strict: no checkout bots, no CAPTCHA bypassing, and no native mobile binaries."

### Slide 4 — 3. System Design: Architecture (`2:30 - 3:20`)
> "Our architecture follows Sommerville's service-oriented design from Chapter 18 and reliability controls from Chapter 14 across four decoupled layers shown here: the React dashboard, the Express API and SQLite/Prisma store, the `node-cron` worker routing URLs through our modular adapters, and the Rule Engine feeding Discord webhooks."

### Slide 5 — 3. System Design: UML Use Case & Class (`3:20 - 4:00`)
> "On the left is our Use Case diagram showing the six core user and worker actions. On the right is the Class diagram: `ScraperWorker` throttles requests through `RateLimiter`, extracts product data via `JsonLdAdapter`, `HtmlAdapter`, or `MockAdapter`, and normalizes prices before evaluation."

### Slide 6 — 3. System Design: Sequence & Data Model (`4:00 - 4:30`)
> "On the left is the runtime sequence from polling a URL to checking cooldowns and posting a Discord embed. On the right is our Prisma ER schema connecting `Watch` 1-to-1 with `Rule` and 1-to-many with `PriceSnapshot` and `AlertLog`. Now Taha will show the working prototype."

---

## Speaker 2: Taha Gillani (~4.5 Minutes)

### Slide 7 — 4. Demo of Working Prototype (`4:30 - 9:00`)
*[Switch screen to `http://localhost:5173/` side-by-side with your Discord channel.]*

> - **Step 01 — Tracked Products and Test Alert (`~1:00`):**
>   "Here is the live PriceHawk dashboard. On the left are our tracked products; on the right is the RTX 4070 Super with its Chart.js price history and red dashed target line at `$549.99`. Clicking **Edit Rule** shows our target price, 8% minimum discount, excluded keywords (`Refurbished`, `Open Box`, `Used`), and Discord webhook. Let's click **Test Discord Alert**, and right away the verification embed appears in Discord."
> - **Step 02 — Refurbished Trap (`~1:05`):**
>   "Next, let's open **Test Storefront**. Suppose a store drops the price to `$489.99`, well below our `$549.99` target, but puts *Refurbished* in the title. When I click **Simulate Refurbished Listing**, PriceHawk checks the page, matches the excluded keyword, and blocks the alert completely so Discord stays quiet."
> - **Step 03 — Genuine Drop to Discord (`~1:15`):**
>   "Now a real new listing drops to `$519.99`. Clicking **Simulate Price Drop** satisfies all conditions and delivers the Discord embed with price, discount percentage, stock state, and link. Back on **Tracked Products**, the Chart.js curve updates below the target line."
> - **Step 04 — Cooldown and Restock (`~1:10`):**
>   "If I click **Check Price** again right away, PriceHawk finds the recent alert inside our 30-minute cooldown and logs `Cooldown` in **Alert History** instead of sending a duplicate. Back in **Test Storefront**, clicking **Simulate Restock** flips the Keychron keyboard to In Stock at `$169` and fires a restock alert, and **Simulate Rate Limit** demonstrates HTTP 429 retry recovery. I'll hand it over to Zain for challenges, testing, and future work."

---

## Speaker 3: Zain Naeem (~4.5 Minutes)

### Slide 8 — 5. Challenges and Solutions (`9:00 - 10:30`)
> "Thanks Taha. We ran into three main engineering challenges:
> 1. **Anti-Bot Walls:** Live retail sites change markup and block automated test runs, so we built an in-process Mock Storefront alongside our JSON-LD and CSS adapters for repeatable tests and demos.
> 2. **Alert Fatigue:** Minute-by-minute polling would spam Discord on the same deal, which we solved by combining negative keyword filtering with `AlertLog` cooldown gating.
> 3. **429s and Proxies:** Burst requests cause HTTP 429 errors, and in proxied environments Axios routed `localhost` through `http_proxy`. Exponential backoff retries and a loopback proxy bypass resolved both."

### Slide 9 — 6. Testing Summary (`10:30 - 12:15`)
> "For verification, all 24 Jest unit and integration tests across 5 suites pass, with 87.1% coverage across core services (`priceNormalizer`, `ruleEngine`, `rateLimiter`, and `notifier`), zero ESLint errors or warnings, and a clean Vite production build. Our Supertest integration suite verifies the full flow end to end against a live HTTP test server: blocking a refurbished trap, recovering from a simulated HTTP 429, sending the Discord embed once, and suppressing a duplicate check inside the cooldown window."

### Slide 10 — 7. Future Work (`12:15 - 13:30`)
> "Looking ahead, our main next step is getting PriceHawk working reliably with live real-time retail sites using proper bot-mitigation workarounds and authorized feeds, alongside migrating Prisma to PostgreSQL with distributed Redis/BullMQ workers and adding user accounts with saved rule presets. Thank you everyone—happy to take any questions."
