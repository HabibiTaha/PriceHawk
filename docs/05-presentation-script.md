# PriceHawk — Timed Presentation Script (13.5 Minutes)

**Google Slides Deck:** https://docs.google.com/presentation/d/120cdDYFWfyBzLi65O7yJk20_zDwICgzkDfFXSQKXh1k/edit  
**Speakers:** Abdurahman Hassan (~4.5 min) • Taha Gillani (~4.5 min) • Zain Naeem (~4.5 min)

---

## Speaker 1: Abdurahman Hassan (~4.5 Minutes)

### Slide 1 — Title (`0:00 – 0:30`)
> "Hi everyone, we’re Abdurahman, Taha, and Zain, and our CPSC 3720 project is **PriceHawk**—an automated multi-source price and inventory monitoring system. The goal is simple: stop manually refreshing store tabs and only get notified on Discord when a genuine deal actually happens."

### Slide 2 — The Problem (`0:30 – 1:45`)
> "If you’ve ever tried buying a graphics card, keyboard, or limited-stock hardware online, you run into three problems:
> 1. **Manual refreshing wastes time** and you still miss flash restocks that sell out in minutes.
> 2. **Existing price trackers are noisy**—they’ll ping you when a listing drops by five cents, or worse, when a third-party seller posts an open-box or refurbished unit under the same product page.
> 3. **Browser extensions don’t integrate cleanly with team or personal workflows** like Discord webhooks.
> That’s the gap PriceHawk solves."

### Slide 3 — What PriceHawk Does (`1:45 – 2:45`)
> "In one sentence, PriceHawk monitors product URLs, filters out the noise, and alerts Discord.
> On the **in-scope** side, we built a React and Chart.js web dashboard, a scheduled background scraper with compound boolean rules, and instant Discord embeds with cooldown protection.
> Just as important are our **out-of-scope boundaries**: PriceHawk is strictly a monitoring and alerting tool—no automated checkout or scalping bots, no CAPTCHA bypassing, and no native mobile binaries."

### Slide 4 — System Architecture (`2:45 – 4:30`)
> "Our architecture follows Sommerville’s service-oriented design from Chapter 18 and dependability patterns from Chapter 14. We separated the system into four layers:
> 1. **React UI** for managing watches and visualizing historical price charts.
> 2. **Express REST API backed by Prisma and SQLite**, storing four core tables: `Watch`, `Rule` (1-to-1), `PriceSnapshot` (1-to-many), and `AlertLog` (1-to-many).
> 3. **A `node-cron` background worker** that routes URLs to modular site adapters—supporting Schema.org JSON-LD, custom CSS selectors, and a local Mock Storefront.
> 4. **Our Rule Engine and Discord Notifier**, which checks cooldown windows before sending an embed.
> Next, Taha will explain how our filtering works and walk you through the live demo."

---

## Speaker 2: Taha Gillani (~4.5 Minutes)

### Slide 5 — Signal Over Noise (`4:30 – 5:15`)
> "Thanks Abdurahman. Before I switch to the live app, here’s what makes PriceHawk reliable under the hood:
> - **Compound Rules:** Every enabled condition evaluates with logical AND—the item has to be in stock, below your target price or minimum discount percentage, and free of excluded keywords like *Refurbished*.
> - **Cooldown Gate:** Once an alert fires, `AlertLog` suppresses repeat notifications for your configured cooldown window.
> - **429 Backoff:** Each domain is rate-limited with randomized jitter, and if a server returns HTTP 429, PriceHawk backs off exponentially and retries."

### Slide 6 — Live Prototype Demo (`5:15 – 9:00`)
*[Switch screen to `http://localhost:5173/` side-by-side with your Discord channel.]*

> - **Step 01 — Tracked Products & Test Alert (`~0:50`):**
>   "Here is the PriceHawk dashboard. On the left are our tracked products; on the right is the RTX 4070 Super with its Chart.js price history and red dashed target line at `$549.99`. If I click **Edit Rule**, you can see our target price, 8% minimum discount, excluded keywords (`Refurbished`, `Open Box`, `Used`), and Discord webhook. Let’s click **Test Discord Alert**—and right there in Discord, our verification embed lands."
> - **Step 02 — Refurbished Trap (`~0:55`):**
>   "Now let’s open **Test Storefront**. Suppose a store drops the price to `$489.99`—well below our `$549.99` target—but it’s a *Refurbished* unit. I’ll click **Simulate Refurbished Listing**. PriceHawk scrapes the page, sees `"Refurbished"` in the title, and blocks the alert completely—nothing spams Discord."
> - **Step 03 — Genuine Drop → Live Discord Embed (`~1:00`):**
>   "Now a real new-in-box drop happens at `$519.99`. When I click **Simulate Price Drop**, all rule predicates pass and the rich Discord embed arrives instantly with the price, discount percentage, stock status, and direct link. Back on **Tracked Products**, the Chart.js curve updates below the target line."
> - **Step 04 — Cooldown & Restock (`~1:00`):**
>   "If I click **Check Price** again right away, PriceHawk sees the recent alert inside our 30-minute cooldown and logs `Cooldown` in **Alert History** instead of double-pinging Discord. Finally, in **Test Storefront**, clicking **Simulate Restock** flips the Keychron keyboard from *Out of Stock* to *In Stock* at `$169`, firing a restock alert, and **Simulate Rate Limit** proves HTTP 429 retry recovery. I’ll hand it over to Zain for challenges, testing, and future work."

---

## Speaker 3: Zain Naeem (~4.5 Minutes)

### Slide 7 — Testing & Lessons Learned (`9:00 – 12:00`)
> "Thanks Taha. Building PriceHawk taught us three key engineering lessons:
> 1. **Deterministic Testing:** Scraping live retail sites in automated tests is flaky because of DOM changes and bot protection. Building our in-process Mock Storefront with real HTML and JSON-LD gave our Supertest integration suite 100% repeatability.
> 2. **Explainable Filtering:** Returning clear rejection reasons—like which excluded keyword matched—made both debugging and the UI dramatically clearer.
> 3. **Real Bugs Caught:** During testing we caught and fixed an ESLint JSX configuration mismatch, dry-run cooldown gating, HTML title escaping, and even a loopback HTTP proxy issue where `axios` tried routing `localhost` through a system proxy.
>
> On the quality side, **all 24 Jest unit and integration tests across 5 suites pass**, covering price normalization, compound rules, JSON-LD/CSS adapters, Discord retry logic, and the full end-to-end drop-to-cooldown flow, with **86.9% coverage on core services** and **zero ESLint errors**."

### Slide 8 — What’s Next & Q&A (`12:00 – 13:30`)
> "Looking ahead, because our notifier and database layers are decoupled, we can cleanly extend PriceHawk with:
> - **Slack, SMTP email, and mobile push** notification adapters,
> - **PostgreSQL with dedicated Redis/BullMQ workers** for high-volume horizontal scaling,
> - **User accounts and saved rule presets** for multi-user teams.
>
> Thank you—we’d be happy to take any questions!"
