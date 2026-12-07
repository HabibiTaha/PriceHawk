# PriceHawk — Design Documentation (CPSC 3720)

**Authors:** Abdurahman Hassan, Taha Gillani, Zain Naeem  
**Course:** CPSC 3720 — Software Engineering (Deliverable 2: 8%)

---

## 1. System Architecture

PriceHawk follows a decoupled, service-oriented design (Sommerville Ch. 18) paired with fault-tolerant dependability controls (Sommerville Ch. 14). Four primary logical layers isolate presentation, API orchestration, background extraction, and notification delivery:

1. **Client Web Dashboard (React 19 + Vite + Chart.js):** Organized into three workspace views—**Tracked Products** (master-detail monitor list, Chart.js price history, plain-English alert rule summary, and quick actions), **Alert History** (audit log of dispatched embeds and cooldown suppressions), and **Test Storefront** (built-in simulator controls for live price-drop, restock, and rate-limit testing).
2. **REST API Layer (Express.js):** Validates incoming watch/rule configurations, exposes historical snapshots and alert logs, and provides manual poll/test-webhook endpoints.
3. **Scraping & Extraction Worker (`node-cron` + Modular Adapters):** Polls active watches on a scheduled interval with randomized jitter and per-domain rate limits. Routes each URL to the appropriate adapter (`MockAdapter`, `JsonLdAdapter`, or `HtmlAdapter`) and normalizes titles, prices, stock flags, and seller metadata.
4. **Rule Engine & Discord Notifier:** Evaluates compound boolean predicates (`inStock`, negative keyword exclusion, target price ceiling, minimum % drop), verifies alert cooldown windows, and dispatches rich Discord webhook embeds with exponential backoff retries.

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
    DISCORD -->|Records SENT / SKIPPED / FAILED| DB
```

---

## 2. Use Case Diagram & Descriptions

```mermaid
flowchart LR
    USER(["End User / Buyer"])
    CRON(["Scheduled Cron Worker"])
    DISCORD(["Discord Webhook Service"])

    UC1(["UC-1: Add & Configure Product Watch"])
    UC2(["UC-2: Manage Watches (Edit / Pause / Delete)"])
    UC3(["UC-3: View Price History & Alert Logs"])
    UC4(["UC-4: Test Discord Webhook"])
    UC5(["UC-5: Poll Product & Extract Snapshot"])
    UC6(["UC-6: Evaluate Compound Rule & Dispatch Alert"])

    USER --> UC1
    USER --> UC2
    USER --> UC3
    USER --> UC4
    CRON --> UC5
    UC5 --> UC6
    UC6 --> DISCORD
    UC4 --> DISCORD
```

### Formal Use Case Descriptions

#### UC-1: Add & Configure Product Watch
- **Primary Actor:** End User
- **Preconditions:** PriceHawk dashboard and backend API are running.
- **Main Flow:**
  1. User clicks **+ Watch** in the dashboard.
  2. User enters product URL, display name, baseline price, and optional CSS selectors.
  3. User configures compound rule parameters: target price ceiling, minimum drop percentage, negative keywords (e.g., `"Refurbished"`), restock requirement, cooldown minutes, and Discord Webhook URL.
  4. Backend validates inputs, creates `Watch` and `Rule` records via Prisma, and returns HTTP `201`.
- **Exception Flow:** Invalid URL or missing required price fields returns HTTP `400` with a validation error banner in the UI.

#### UC-4: Test Discord Webhook
- **Primary Actor:** End User
- **Preconditions:** User supplies a valid Discord Incoming Webhook URL (or enables dry-run preview mode).
- **Main Flow:**
  1. User clicks **Test Webhook** on a watch or in the Alert Logs panel.
  2. Backend sends a sample Discord embed via `notifier.js`.
  3. Discord channel displays the verification embed and an `AlertLog` entry (`SENT`) is recorded.
- **Exception Flow:** Invalid webhook URL or HTTP `4xx/5xx` logs `FAILED` with the error message and returns diagnostic feedback to the UI.

#### UC-5 & UC-6: Scheduled Poll, Rule Evaluation & Alert Dispatch
- **Primary Actor:** Scheduled Cron Worker (or manual **Check Now** trigger)
- **Preconditions:** At least one watch has `status = ACTIVE`.
- **Main Flow:**
  1. Worker applies per-domain rate limiting and randomized polling jitter.
  2. Adapter fetches HTML via Axios (handling HTTP `429` via `Retry-After` / exponential backoff) and parses `{ title, price, inStock, seller }`.
  3. Backend saves a `PriceSnapshot` and updates `Watch.currentPrice`.
  4. `RuleEngine` evaluates all enabled conditions (stock, negative keywords, price ceiling, percentage drop).
  5. If matched, `Notifier` checks `AlertLog` for a prior `SENT` alert within `cooldownMinutes`.
  6. If outside cooldown, `Notifier` posts a Discord embed with exponential backoff retries and logs `SENT`.
- **Alternate Flows:**
  - *Negative keyword match (e.g., `"Refurbished"`):* Rule evaluation returns `matched = false` with explicit rejection reason; no alert sent.
  - *Within cooldown window:* `Notifier` suppresses the duplicate webhook call and logs `SKIPPED_COOLDOWN`.

---

## 3. Class Diagram

```mermaid
classDiagram
    class ScraperWorker {
        -boolean isRunning
        -object metrics
        +start(cronExpr)
        +stop()
        +runCycle() Promise~object~
        +pollSingleWatch(watchId) Promise~object~
        +getHealth() object
    }

    class RateLimiter {
        -Map~string, number~ lastDomainRequest
        +waitForDomain(domain, minIntervalMs) Promise~void~
        +computeBackoff(attempt, retryAfterHeader) number
    }

    class BaseAdapter {
        <<interface>>
        +extract(html, url, selectorConfig) NormalizedProduct
    }

    class JsonLdAdapter {
        +extract(html, url) NormalizedProduct
    }

    class HtmlAdapter {
        +extract(html, url, selectorConfig) NormalizedProduct
    }

    class MockAdapter {
        +extract(html, url) NormalizedProduct
    }

    class PriceNormalizer {
        +parsePrice(rawValue) number|null
        +calculateDropPercent(baseline, current) number
    }

    class RuleEngine {
        +evaluate(snapshot, watch, rule) EvaluationResult
    }

    class DiscordNotifier {
        +isInCooldown(watchId, cooldownMinutes) Promise~boolean~
        +buildEmbed(watch, snapshot, evalResult) object
        +sendWithRetry(webhookUrl, payload) Promise~object~
        +dispatchAlert(watch, snapshot, rule, evalResult) Promise~AlertLog~
    }

    ScraperWorker --> RateLimiter : throttles via
    ScraperWorker --> BaseAdapter : selects & executes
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

### 4.1 Scheduled Poll → Price Drop → Discord Alert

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
    Cron->>RL: waitForDomain(watch.domain)
    Cron->>Site: HTTP GET watch.url
    Site-->>Cron: 200 OK (HTML + JSON-LD)
    Cron->>DB: create PriceSnapshot & update Watch
    Cron->>RE: evaluate(snapshot, watch, watch.rule)
    RE-->>Cron: { matched: true, dropPercent: 11.7 }
    Cron->>DN: dispatchAlert(watch, snapshot, rule, evalResult)
    DN->>DB: findFirst AlertLog (status=SENT, within cooldown)
    DB-->>DN: null (not in cooldown)
    DN->>Discord: POST embed JSON
    Discord-->>DN: 204 No Content
    DN->>DB: create AlertLog(status="SENT")
```

### 4.2 Negative Keyword Rejection & Cooldown Suppression

```mermaid
sequenceDiagram
    autonumber
    participant Cron as ScraperWorker
    participant RE as RuleEngine
    participant DN as DiscordNotifier
    participant DB as Prisma / SQLite

    Note over Cron,RE: Case A: Title contains "Refurbished"
    Cron->>RE: evaluate(snapshot["Refurbished RTX 4070"], watch, rule)
    RE-->>Cron: { matched: false, reasons: ["Excluded keyword: Refurbished"] }
    Note over Cron: No Discord request dispatched

    Note over Cron,DB: Case B: Second genuine drop within 30m cooldown
    Cron->>RE: evaluate(snapshot["RTX 4070"], watch, rule)
    RE-->>Cron: { matched: true }
    Cron->>DN: dispatchAlert(...)
    DN->>DB: check recent SENT AlertLog (< cooldownMinutes)
    DB-->>DN: Found recent SENT alert
    DN->>DB: create AlertLog(status="SKIPPED_COOLDOWN")
```

### 4.3 HTTP 429 Rate Limit & Exponential Backoff Recovery

```mermaid
sequenceDiagram
    autonumber
    participant Cron as ScraperWorker
    participant RL as RateLimiter
    participant Site as Target Store

    Cron->>Site: HTTP GET watch.url (Attempt 1)
    Site-->>Cron: 429 Too Many Requests (Retry-After: 1s)
    Cron->>RL: computeBackoff(attempt=1, retryAfter="1")
    RL-->>Cron: wait 1000ms + jitter
    Cron->>Site: HTTP GET watch.url (Attempt 2)
    Site-->>Cron: 200 OK (HTML)
```

---

## 5. Data Models & Relational ER Schema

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
        float currentPrice
        boolean inStock
        string seller
        string selectorConfig "JSON optional"
        datetime lastCheckedAt
        int consecutiveFailures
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
    }

    PRICE_SNAPSHOT {
        int id PK
        int watchId FK
        string title
        float price
        boolean inStock
        string seller
        datetime capturedAt
    }

    ALERT_LOG {
        int id PK
        int watchId FK
        string channel "DISCORD"
        string status "SENT | FAILED | SKIPPED_COOLDOWN"
        string message
        float triggeredPrice
        string errorDetail "nullable"
        datetime sentAt
    }
```

---

## 6. User Interface Mockups

1. **Tracked Products Workspace** (`docs/mockups/dashboard-mockup.svg`): Features a clean 3-tab sidebar (**Tracked Products**, **Alert History**, **Test Storefront**), master-detail product selector with search/status filtering, 4-column price/availability summary, smooth Chart.js price trend with target ceiling overlay, plain-English Alert Rule summary, and one-click **Test Discord Alert**.
2. **Watch & Rule Editor Modal** (`docs/mockups/rule-builder-mockup.svg`): Allows users to register a product URL, set a starting price, define target price ceiling, minimum percentage discount, chip-based negative keyword exclusions, stock requirements, cooldown duration, and Discord webhook URL.
