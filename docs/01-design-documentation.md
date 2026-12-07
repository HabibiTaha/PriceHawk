# PriceHawk Design Documentation (CPSC 3720)

Authors: Abdurahman Hassan, Taha Gillani, Zain Naeem  
Course: CPSC 3720 (Software Engineering)

---

## 1. System Architecture

PriceHawk uses a layered, service-oriented design (Sommerville Ch. 18) combined with fault-tolerant scraping and alerting controls (Sommerville Ch. 14). Four parts separate the user interface, API and storage, scheduled scraping, and alert delivery:

1. **Web Dashboard (React 19, Vite, Chart.js):** Split into three views: **Tracked Products** (product list with search and status filters, price history chart, rule summary, and quick actions), **Alert History** (log of sent alerts, previews, failures, and cooldown suppressions), and **Test Storefront** (controls for testing price drops, restocks, keyword filters, and HTTP 429 retries).
2. **REST API (Express.js):** Validates watch and rule inputs, serves snapshot history and alert logs, exposes manual price checks and test-alert endpoints, and hosts the local `/mock-store` HTML pages.
3. **Scraper Worker (`node-cron` and site adapters):** Polls active watches on a schedule with per-domain rate limiting and random jitter. Routes each URL to `MockAdapter`, `JsonLdAdapter`, or `HtmlAdapter`, then normalizes title, price, stock status, and seller name.
4. **Rule Engine and Discord Notifier:** Evaluates compound rules (in-stock check, excluded keywords, target price cap, minimum discount percentage), checks recent alert history for cooldowns, and posts Discord webhook embeds with exponential backoff retries.

```mermaid
flowchart LR
    UI["React 19 + Vite Dashboard"] -->|HTTP / JSON| API["Express REST API"]
    API -->|Prisma ORM| DB[("SQLite / PostgreSQL")]
    CRON["Node-Cron Worker"] -->|Per-Domain Rate Limit + Jitter| ROUTER["Adapter Router"]
    ROUTER --> JSONLD["JsonLdAdapter"]
    ROUTER --> HTML["HtmlAdapter"]
    ROUTER --> MOCK["MockAdapter"]
    JSONLD & HTML & MOCK -->|Axios + 429 Backoff| SITES["Target Web Pages / Mock Store"]
    ROUTER -->|Normalized Snapshot| ENGINE["Rule Evaluation Engine"]
    ENGINE -->|Reads Rule & AlertLog| DB
    ENGINE -->|Match & Not in Cooldown| DISCORD["Discord Notifier"]
    DISCORD -->|Rich Embed + Exp. Backoff| WEBHOOK["Discord Webhook API"]
    DISCORD -->|Records SENT / DRY_RUN / SKIPPED / FAILED| DB
```

---

## 2. Use Case Diagram and Descriptions

```mermaid
flowchart LR
    USER(["End User"])
    CRON(["Cron Worker"])
    DISCORD(["Discord Webhook"])

    UC1(["UC-1: Add and Configure Watch"])
    UC2(["UC-2: Edit, Pause, or Delete Watch"])
    UC3(["UC-3: View Price History and Alert Logs"])
    UC4(["UC-4: Send Test Discord Alert"])
    UC5(["UC-5: Poll Product Page"])
    UC6(["UC-6: Evaluate Rule and Dispatch Alert"])

    USER --> UC1
    USER --> UC2
    USER --> UC3
    USER --> UC4
    CRON --> UC5
    UC5 --> UC6
    UC6 --> DISCORD
    UC4 --> DISCORD
```

### Use Case Specifications

#### UC-1: Add and Configure Product Watch
- Primary Actor: End User
- Preconditions: The PriceHawk backend and frontend are running.
- Main Flow:
  1. The user clicks **Track Product** in the top bar.
  2. The user enters the product URL, product name, and starting price.
  3. The user configures rule settings: target price, minimum discount percentage, excluded keywords (e.g., `Refurbished`), stock requirement, cooldown in minutes, and Discord webhook URL.
  4. The backend validates the URL and baseline price, stores the `Watch` and `Rule` rows through Prisma, and returns HTTP `201`.
- Exception Flow: An invalid URL or non-positive starting price returns HTTP `400` and displays an error inside the modal. *(Custom CSS selectors for non-standard HTML pages are also supported through the `selectorConfig` field on the `POST /api/watches` API.)*

#### UC-4: Send Test Discord Alert
- Primary Actor: End User
- Preconditions: A watch exists and either the rule or `backend/.env` has a Discord webhook URL (otherwise a dry-run preview is logged).
- Main Flow:
  1. The user clicks **Test Discord Alert** on a product card or **Send Test Alert** in **Alert History**.
  2. `notifier.js` builds a test embed and posts it to Discord (or records `DRY_RUN` if no webhook URL is configured).
  3. The alert log entry is saved and shown in **Alert History**.
- Exception Flow: If Discord returns an error, `notifier.js` logs `FAILED` with the error message and displays a toast notification in the UI.

#### UC-5 & UC-6: Poll Product, Evaluate Rule, and Dispatch Alert
- Primary Actor: Cron Worker (or manual **Check Price** / **Refresh All** action)
- Preconditions: At least one watch has `status = ACTIVE`.
- Main Flow:
  1. `RateLimiter` enforces per-domain request spacing and random jitter before fetching the URL.
  2. `adapters/index.js` extracts `{ title, price, inStock, seller }` and `ScraperWorker` saves a `PriceSnapshot` while updating `Watch`.
  3. `evaluateRule` checks all active conditions: stock status, excluded keywords, target price ceiling, and minimum drop percentage.
  4. If all conditions match, `dispatchAlert` checks `AlertLog` for a recent `SENT` or `DRY_RUN` entry within `cooldownMinutes`.
  5. Outside the cooldown window, `notifier.js` posts the Discord embed (retrying on `429` or `5xx`) and writes a `SENT` log entry.
- Alternate Flows:
  - Excluded keyword match (for example, `Refurbished` in the title): `evaluateRule` returns `matched: false` with the matched keyword reason and skips Discord.
  - Inside cooldown window: `dispatchAlert` skips posting to Discord and records `SKIPPED_COOLDOWN` in `AlertLog`.

---

## 3. Class Diagram

```mermaid
classDiagram
    class ScraperWorker {
        -boolean isPolling
        -object health
        +start(cronExpr)
        +stop()
        +runCycle() Promise~object~
        +pollWatch(watch) Promise~object~
        +pollWatchById(watchId) Promise~object~
        +getHealth() object
    }

    class RateLimiter {
        -Map~string, number~ lastRequestByDomain
        +waitForDomain(domain) Promise~number~
        +computeBackoffMs(attempt, retryAfterHeader) number
        +fetchHtml(url, options) Promise~object~
    }

    class BaseAdapter {
        <<interface>>
        +extract(html, url, selectorConfig) NormalizedProduct
    }

    class JsonLdAdapter {
        +extractFromJsonLd(html) NormalizedProduct
    }

    class HtmlAdapter {
        +extractFromHtml(html, selectorConfig) NormalizedProduct
    }

    class MockAdapter {
        +extractFromMockStore(html) NormalizedProduct
    }

    class PriceNormalizer {
        +parsePrice(rawValue) number|null
        +calculateDropPercent(baseline, current) number
        +normalizeStock(rawStock) boolean
    }

    class RuleEngine {
        +parseNegativeKeywords(raw) string[]
        +evaluateRule(snapshot, watch, rule) EvaluationResult
    }

    class DiscordNotifier {
        +isInCooldown(prismaClient, watchId, cooldownMinutes) Promise~boolean~
        +buildDiscordEmbed(watch, snapshot, evalResult) object
        +sendWebhookWithRetry(webhookUrl, payload) Promise~object~
        +dispatchAlert(params) Promise~AlertLog~
        +sendTestWebhook(params) Promise~AlertLog~
    }

    ScraperWorker --> RateLimiter : throttles via
    ScraperWorker --> BaseAdapter : routes to
    ScraperWorker --> RuleEngine : evaluates snapshot
    ScraperWorker --> DiscordNotifier : triggers on match
    BaseAdapter <|.. JsonLdAdapter
    BaseAdapter <|.. HtmlAdapter
    BaseAdapter <|.. MockAdapter
    JsonLdAdapter --> PriceNormalizer : normalizes price
    HtmlAdapter --> PriceNormalizer : normalizes price
    MockAdapter --> PriceNormalizer : normalizes price
```

---

## 4. Sequence Diagrams

### 4.1 Scheduled Poll, Price Drop, and Discord Alert

```mermaid
sequenceDiagram
    autonumber
    participant Cron as ScraperWorker
    participant RL as RateLimiter
    participant Site as Retail / Mock Store
    participant RE as RuleEngine
    participant DB as Prisma / SQLite
    participant DN as DiscordNotifier
    participant Discord as Discord Webhook

    Cron->>DB: findMany(Watch where status = ACTIVE)
    Cron->>RL: fetchHtml(watch.url)
    RL->>Site: HTTP GET watch.url
    Site-->>RL: 200 OK (HTML + JSON-LD)
    Cron->>DB: create PriceSnapshot & update Watch
    Cron->>RE: evaluateRule(snapshot, watch, watch.rule)
    RE-->>Cron: { matched: true, dropPercent: 13.3 }
    Cron->>DN: dispatchAlert(watch, snapshot, rule, evalResult)
    DN->>DB: findFirst AlertLog (SENT/DRY_RUN within cooldown)
    DB-->>DN: null
    DN->>Discord: POST embed JSON
    Discord-->>DN: 204 No Content
    DN->>DB: create AlertLog(status="SENT")
```

### 4.2 Negative Keyword Rejection and Cooldown Suppression

```mermaid
sequenceDiagram
    autonumber
    participant Cron as ScraperWorker
    participant RE as RuleEngine
    participant DN as DiscordNotifier
    participant DB as Prisma / SQLite

    Note over Cron,RE: Case A: Title contains "Refurbished"
    Cron->>RE: evaluateRule(snapshot["Refurbished RTX 4070"], watch, rule)
    RE-->>Cron: { matched: false, reasons: ["Matched excluded keyword: Refurbished"] }
    Note over Cron: No Discord request sent

    Note over Cron,DB: Case B: Second genuine drop within 30m cooldown
    Cron->>RE: evaluateRule(snapshot["RTX 4070"], watch, rule)
    RE-->>Cron: { matched: true }
    Cron->>DN: dispatchAlert(...)
    DN->>DB: check recent SENT/DRY_RUN AlertLog (< cooldownMinutes)
    DB-->>DN: Found recent alert
    DN->>DB: create AlertLog(status="SKIPPED_COOLDOWN")
```

### 4.3 HTTP 429 Rate Limit and Exponential Backoff

```mermaid
sequenceDiagram
    autonumber
    participant RL as RateLimiter
    participant Site as Target Store

    RL->>Site: HTTP GET watch.url (Attempt 1)
    Site-->>RL: 429 Too Many Requests (Retry-After: 1)
    RL->>RL: computeBackoffMs(0, "1") -> wait ~1s + jitter
    RL->>Site: HTTP GET watch.url (Attempt 2)
    Site-->>RL: 200 OK (HTML)
```

---

## 5. Data Models and Relational Schema

```mermaid
erDiagram
    WATCH ||--|| RULE : "has one"
    WATCH ||--o{ PRICE_SNAPSHOT : "records"
    WATCH ||--o{ ALERT_LOG : "generates"

    WATCH {
        int id PK
        string url
        string domain
        string productName
        string status "ACTIVE | PAUSED | ERROR"
        float baselinePrice
        float currentPrice "nullable"
        boolean inStock
        string seller "nullable"
        string selectorConfig "nullable"
        datetime lastCheckedAt "nullable"
        string lastError "nullable"
        int consecutiveFailures
        datetime createdAt
        datetime updatedAt
    }

    RULE {
        int id PK
        int watchId FK
        float targetPrice "nullable"
        float minDropPercent "nullable"
        string negativeKeywords "JSON array"
        boolean requireInStock
        int cooldownMinutes
        string discordWebhookUrl "nullable"
        datetime createdAt
        datetime updatedAt
    }

    PRICE_SNAPSHOT {
        int id PK
        int watchId FK
        string title
        float price
        boolean inStock
        string seller "nullable"
        datetime capturedAt
    }

    ALERT_LOG {
        int id PK
        int watchId FK
        string channel "DISCORD"
        string status "SENT | FAILED | SKIPPED_COOLDOWN | DRY_RUN"
        string message
        float triggeredPrice "nullable"
        float dropPercent "nullable"
        string errorDetail "nullable"
        datetime sentAt
    }
```

---

## 6. User Interface Mockups

1. **Tracked Products Workspace** (`docs/mockups/dashboard-mockup.svg`): Shows the 3-tab sidebar (**Tracked Products**, **Alert History**, **Test Storefront**), master-detail product list with search and status filters, 4-column price and stock summary, smooth Chart.js price trend with dashed target line, plain-English Alert Rule summary, and **Test Discord Alert** button.
2. **Watch and Rule Editor Modal** (`docs/mockups/rule-builder-mockup.svg`): Lets users configure a product URL, product name, starting price, target price, minimum discount percentage, keyword exclusion chips, cooldown duration, stock requirement, and Discord webhook URL.
