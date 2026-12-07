# PriceHawk Design Documentation

Course: CPSC 3720  
Team: Abdurahman Hassan, Taha Gillani, Zain Naeem

---

## 1. System Architecture

PriceHawk is split into four separate parts so the user interface, database API, background scraper, and Discord alerting logic stay decoupled (Sommerville Ch. 18), while rate limiting and retry handling keep polling reliable (Sommerville Ch. 14).

The React 19 dashboard (built with Vite and Chart.js) has three views: Tracked Products, Alert History, and Test Storefront. It talks to an Express REST API backed by SQLite and Prisma ORM. On the background side, a `node-cron` worker polls active watches through modular adapters (`JsonLdAdapter`, `HtmlAdapter`, and `MockAdapter`), passes extracted product data to the rule evaluator, and sends Discord webhook embeds when rules match outside the cooldown window.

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

### UC-1: Add and Configure Product Watch

The user clicks Track Product in the top bar and fills in the product URL, product name, and starting price. Inside the same modal, they can set a target price, minimum discount percentage, excluded keywords like `Refurbished`, an in-stock requirement, a cooldown duration in minutes, and a Discord webhook URL. When saved, the Express API validates the URL and starting price, creates the `Watch` and `Rule` rows in SQLite via Prisma, and returns HTTP `201`. If the URL is malformed or the price is missing, the API returns HTTP `400` and the modal shows the error message. Custom CSS selectors can also be supplied via `selectorConfig` on `POST /api/watches`.

### UC-4: Send Test Discord Alert

When the user clicks Test Discord Alert on a product card or Send Test Alert in Alert History, the backend calls `notifier.js` to send a sample embed to the configured Discord webhook URL (or logs a `DRY_RUN` entry if no webhook is set). If Discord rejects the request, `notifier.js` stores a `FAILED` record in `AlertLog` with the error message and the dashboard displays a toast notification.

### UC-5 & UC-6: Poll Product, Evaluate Rule, and Dispatch Alert

Whether triggered by the cron schedule or by clicking Check Price / Refresh All, `ScraperWorker` loops through active watches and throttles requests per domain using `RateLimiter`. Once an adapter extracts the listing title, price, stock status, and seller, the worker records a `PriceSnapshot` and updates the watch. `evaluateRule` then checks stock availability, excluded keywords, target price, and minimum discount percentage. If all enabled conditions pass, `dispatchAlert` checks `AlertLog` for a recent `SENT` or `DRY_RUN` alert within `cooldownMinutes`. If none exists, it posts the Discord embed with exponential backoff retries on `429` or `5xx` errors and logs `SENT`. If an excluded keyword appears in the title, evaluation stops with a clear reason and no alert is sent; if a recent alert is within the cooldown window, the alert is skipped and logged as `SKIPPED_COOLDOWN`.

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

The workspace mockup (`docs/mockups/dashboard-mockup.svg`) shows the three-tab sidebar (Tracked Products, Alert History, Test Storefront), the searchable product list on the left, and the detail view on the right with price cards, the Chart.js price history line, the rule summary, and the Test Discord Alert button. The rule editor mockup (`docs/mockups/rule-builder-mockup.svg`) shows the modal form for configuring product URLs, price thresholds, excluded keyword chips, cooldown time, stock requirement, and the Discord webhook URL.
