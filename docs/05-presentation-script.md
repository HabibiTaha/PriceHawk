# PriceHawk Presentation Script (13.5 Minutes)

Google Slides Deck: https://docs.google.com/presentation/d/120cdDYFWfyBzLi65O7yJk20_zDwICgzkDfFXSQKXh1k/edit  
Speakers: Abdurahman Hassan (~4.5 min), Taha Gillani (~4.5 min), Zain Naeem (~4.5 min)

---

## Speaker 1: Abdurahman Hassan (~4.5 Minutes)

### Slide 1: Title (`0:00 - 0:30`)
> "Hi everyone, we're Abdurahman, Taha, and Zain, and our CPSC 3720 project is PriceHawk, an automated price and inventory monitor. The idea is straightforward: stop manually refreshing store tabs and only get pinged on Discord when a real deal actually happens."

### Slide 2: The Problem (`0:30 - 1:45`)
> "When you're trying to buy high-demand electronics like GPUs or mechanical keyboards online, three things go wrong:
> 1. Refreshing pages by hand wastes time and you still miss short restocks.
> 2. Basic price trackers are noisy. They alert you for a five-cent dip, or worse, when an open-box or refurbished listing appears under the same product.
> 3. Most browser extensions don't connect cleanly to Discord webhooks for instant notifications.
> That's the gap PriceHawk is built to fix."

### Slide 3: What PriceHawk Does (`1:45 - 2:45`)
> "In short: monitor URLs, filter the noise, and alert Discord.
> On the in-scope side, we built a React and Chart.js dashboard, a scheduled background scraper with compound filtering rules, and Discord webhook embeds with cooldowns.
> On the out-of-scope side, PriceHawk is strictly a monitoring and alerting tool: no auto-checkout or scalping bots, no CAPTCHA bypassing, and no native mobile apps."

### Slide 4: System Architecture (`2:45 - 4:30`)
> "Our design follows Sommerville's service-oriented architecture from Chapter 18 and reliability patterns from Chapter 14 across four layers:
> 1. The React UI for managing watches and viewing price history charts.
> 2. An Express REST API backed by Prisma and SQLite with four tables: `Watch`, `Rule` (1-to-1), `PriceSnapshot` (1-to-many), and `AlertLog` (1-to-many).
> 3. A `node-cron` background worker that routes URLs to modular site adapters for Schema.org JSON-LD, custom CSS selectors, and our local mock storefront.
> 4. The rule evaluator and Discord notifier, which checks cooldowns before sending an embed.
> Next, Taha will cover our filtering controls and show the live app."

---

## Speaker 2: Taha Gillani (~4.5 Minutes)

### Slide 5: Signal Over Noise (`4:30 - 5:15`)
> "Thanks Abdurahman. Before switching to the browser, here is how PriceHawk filters out bad alerts and handles rate limits:
> - Compound rules combine with AND logic: the item must be in stock, meet your target price or discount percentage, and exclude keywords like Refurbished.
> - A cooldown gate checks `AlertLog` so the same deal doesn't spam Discord every minute.
> - Per-domain jitter and HTTP 429 exponential backoff keep polling polite and resilient."

### Slide 6: Live Prototype Demo (`5:15 - 9:00`)
*[Switch screen to `http://localhost:5173/` side-by-side with your Discord channel.]*

> - **Step 01 — Tracked Products and Test Alert (`~0:50`):**
>   "Here is the live PriceHawk dashboard. On the left are our tracked products; on the right is the RTX 4070 Super with its Chart.js price history and red dashed target line at `$549.99`. Clicking **Edit Rule** shows our target price, 8% minimum discount, excluded keywords (`Refurbished`, `Open Box`, `Used`), and Discord webhook. Let's click **Test Discord Alert**, and right away the verification embed shows up in Discord."
> - **Step 02 — Refurbished Trap (`~0:55`):**
>   "Next, let's open **Test Storefront**. Suppose a store drops the price to `$489.99`, well below our `$549.99` target, but puts *Refurbished* in the title. When I click **Simulate Refurbished Listing**, PriceHawk checks the page, matches the excluded keyword, and blocks the alert completely so Discord stays quiet."
> - **Step 03 — Genuine Drop to Discord (`~1:00`):**
>   "Now a real new listing drops to `$519.99`. Clicking **Simulate Price Drop** satisfies all conditions and delivers the Discord embed with price, discount percentage, stock state, and link. Back on **Tracked Products**, the Chart.js curve updates below the target line."
> - **Step 04 — Cooldown and Restock (`~1:00`):**
>   "If I click **Check Price** again right away, PriceHawk finds the recent alert inside our 30-minute cooldown and logs `Cooldown` in **Alert History** instead of sending a duplicate. Back in **Test Storefront**, clicking **Simulate Restock** flips the Keychron keyboard to In Stock at `$169` and fires a restock alert, and **Simulate Rate Limit** demonstrates HTTP 429 retry recovery. I'll hand it over to Zain for challenges, testing, and future work."

---

## Speaker 3: Zain Naeem (~4.5 Minutes)

### Slide 7: Testing and Lessons Learned (`9:00 - 12:00`)
> "Thanks Taha. Building PriceHawk gave us three main engineering takeaways:
> 1. Scraping live retail sites in automated tests breaks whenever page layouts change or bot checks trigger. Serving our own JSON-LD and HTML mock storefront gave our integration tests reliable, repeatable HTTP coverage.
> 2. Returning clear rejection reasons from the rule engine made both tests and the UI much easier to follow.
> 3. Real bugs came up during development: we fixed an ESLint React JSX configuration gap, added dry-run cooldown gating, escaped HTML titles in the mock storefront, and fixed a loopback proxy issue where Axios routed `localhost` requests through a system HTTP proxy.
>
> All 24 Jest unit and integration tests across 5 suites pass, covering price parsing, compound rules, JSON-LD and CSS adapters, Discord retry logic, and the end-to-end drop and cooldown workflow, alongside zero ESLint errors and a clean production build."

### Slide 8: What's Next and Q&A (`12:00 - 13:30`)
> "Going forward, our modular design makes it straightforward to add:
> - Slack, SMTP email, and mobile push notification channels,
> - PostgreSQL with separate Redis/BullMQ workers for larger polling scale,
> - User accounts and saved rule presets.
>
> Thank you everyone, happy to take any questions."
