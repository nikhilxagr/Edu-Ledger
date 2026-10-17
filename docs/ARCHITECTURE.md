# System Architecture: Student Spend Tracker

## 1. Architectural Overview & Design Philosophy

The **Student Spend Tracker** is architected as a modular, decoupled full-stack monorepo system. It adheres to Clean Architecture and Domain-Driven Design principles, segregating HTTP transport mechanisms from core financial domain logic.

### Architectural Principles:
1. **Defense in Depth**: Security controls operate across multiple layers (Edge, Reverse Proxy, Route Middleware, Service Layer, and Database Constraints).
2. **Immutable Financial History**: Changes to baseline rates (e.g., changing the default hostel fee of ₹2,600) do not mutate closed or past billing records.
3. **Strict Separation of Concerns**: Controllers only handle HTTP parsing and response shaping; all business validation, transaction handling, and calculations reside in Services.
4. **Least Privilege by Default**: Public and registered users are restricted strictly to published read-only projections. Mutations require verified Super Admin claims.

---

## 2. C4 System Context & Container Diagrams

### 2.1 C4 Level 1: System Context Diagram

```mermaid
C4Context
    title System Context Diagram - Student Spend Tracker

    Person(publicUser, "Public Visitor / Student", "Browses published dashboards, reviews monthly expenses, downloads PDF/CSV reports.")
    Person(superAdmin, "Super Admin", "Manages hostel fee schedules, logs mess meals, enters outside expenses, manages budgets, publishes monthly reports.")

    System(studentSpendApp, "Student Spend Tracker System", "Allows recording, computing, visualizing, and reporting student living expenses.")

    System_Ext(mongoAtlas, "MongoDB Atlas", "Managed document database storing financial records, audit logs, and user credentials.")
    System_Ext(vercelCDN, "Vercel Edge Network", "Delivers compiled frontend assets, performs SPA routing and SSL termination.")
    System_Ext(renderPlatform, "Render Web Services", "Hosts Node.js/Express API with auto-restart, log aggregation, and environment isolation.")

    Rel(publicUser, studentSpendApp, "Views published dashboards & reports via HTTPS", "Web Browser")
    Rel(superAdmin, studentSpendApp, "Authenticates via /admin/login, enters expenses & controls publication", "Web Browser")
    Rel(studentSpendApp, mongoAtlas, "Reads/Writes financial records, audit trails, and user credentials", "Mongoose / TLS 1.3")
    Rel(studentSpendApp, vercelCDN, "Deployed & served via", "HTTPS")
    Rel(studentSpendApp, renderPlatform, "Runs backend runtime on", "Node.js v20+")
```

### 2.2 C4 Level 2: Container Diagram

```mermaid
C4Container
    title Container Diagram - Student Spend Tracker Monorepo

    Person(user, "User (Visitor / Student / Admin)", "Accesses the application via browser")

    Container_Boundary(frontendApp, "Frontend SPA (client/)")
        Component(spa, "React + Vite SPA", "TypeScript, Tailwind CSS, Lucide React", "Delivers responsive UI, client-side routing, and interactive Recharts")
        Component(queryClient, "TanStack Query Cache", "TypeScript", "Manages server state, background caching, and optimistic UI updates")
        Component(formValidator, "React Hook Form + Zod", "TypeScript", "Validates input schemas before dispatching network requests")
    Boundary_End()

    Container_Boundary(backendApp, "Backend API (server/)")
        Component(apiGateway, "Express Router & Middleware", "TypeScript, Helmet, CORS, RateLimiter", "Terminates requests, applies security policies and rate limits")
        Component(authGuard, "Auth & RBAC Middleware", "Argon2id, JWT, Cookies", "Verifies authentication tokens, extracts user identity, and verifies roles")
        Component(controllers, "HTTP Controllers", "TypeScript", "Unpacks validated inputs, orchestrates service calls, and formats standard responses")
        Component(services, "Business & Financial Services", "TypeScript", "Contains financial engine, mess deduplication, report generator, and audit logger")
        Component(models, "Mongoose ODM Layer", "TypeScript, Mongoose", "Enforces schema constraints, compound indexes, and query projections")
    Boundary_End()

    ContainerDb(db, "MongoDB Atlas Database", "MongoDB 7.0+", "Stores users, hostel fee schedules, mess logs, outside spending, budgets, and audit logs")

    Rel(user, spa, "Interacts with", "HTTPS")
    Rel(spa, queryClient, "Triggers queries & mutations")
    Rel(spa, formValidator, "Validates user inputs")
    Rel(queryClient, apiGateway, "Sends REST API requests with Credentials", "HTTPS / JSON")
    Rel(apiGateway, authGuard, "Passes request for authentication & role check")
    Rel(authGuard, controllers, "Dispatches authorized request")
    Rel(controllers, services, "Invokes domain operations")
    Rel(services, models, "Executes database queries & transactions")
    Rel(models, db, "Reads & writes documents over TLS", "Mongoose Driver")
```

---

## 3. Trust Boundaries & Security Architecture

```
+-----------------------------------------------------------------------------------+
| TRUST BOUNDARY 0: PUBLIC CLIENT (UNTRUSTED BROWSER ENVIRONMENT)                    |
|  - React 18/19 SPA                                                                |
|  - In-memory TanStack Query Cache                                                  |
|  - UI State Only (No sensitive credentials stored in localStorage/sessionStorage)  |
+-----------------------------------------------------------------------------------+
                                        |
                 HTTPS / TLS 1.3 / SameSite HttpOnly Cookie
                                        v
+-----------------------------------------------------------------------------------+
| TRUST BOUNDARY 1: EDGE & NETWORK SECURITY                                         |
|  - Vercel CDN (Frontend host with strict Content Security Policy headers)         |
|  - CORS Whitelist (Restricted to frontend origin; no wildcard credentials)        |
|  - Helmet HTTP Security Headers (HSTS, X-Content-Type-Options, X-Frame-Options)    |
|  - Express Rate Limiting (5 auth attempts/15min; 100 general api calls/min)        |
+-----------------------------------------------------------------------------------+
                                        |
                                        v
+-----------------------------------------------------------------------------------+
| TRUST BOUNDARY 2: BACKEND CONTROLLER & GATEWAY LAYER                              |
|  - Authentication Verifier: Extracts & verifies JWT from HttpOnly cookie          |
|  - RBAC Interceptor: Checks `user.role === 'super_admin'` for all write routes     |
|  - Zod Request Validator: Rejects non-compliant payloads before service invocation|
+-----------------------------------------------------------------------------------+
                                        |
                                        v
+-----------------------------------------------------------------------------------+
| TRUST BOUNDARY 3: BUSINESS & AUDIT CORE (SERVICE LAYER)                           |
|  - Financial Engine: Enforces hostel fee snapshotting (₹2,600 baseline)           |
|  - Mess Deduplication Engine: Enforces mutual exclusivity (Fixed vs Per-Meal)     |
|  - Audit Trail Engine: Logs actor, IP, timestamp, old state & new state           |
|  - Report Exporter: Streams PDF / CSV with server-verified aggregates             |
+-----------------------------------------------------------------------------------+
                                        |
                                Mongoose / TLS 1.3
                                        v
+-----------------------------------------------------------------------------------+
| TRUST BOUNDARY 4: DATA PERSISTENCE LAYER (MONGODB ATLAS)                          |
|  - Encrypted at Rest & in Transit (TLS 1.3)                                       |
|  - Strict Compound Indexes (Ensuring uniqueness and query acceleration)           |
|  - IP Access Whitelist restricted to Render backend outbound CIDR/NAT              |
+-----------------------------------------------------------------------------------+
```

---

## 4. End-to-End Data Flow Architecture

### 4.1 Authentication & Session Life Cycle

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Super Admin
    participant Client as Frontend SPA
    participant API as Express API (/api/v1/admin/auth/login)
    participant RateLimiter as Rate Limiter
    participant AuthService as Auth Service
    participant DB as MongoDB Atlas

    Admin->>Client: Enters credentials on /admin/login
    Client->>API: POST /api/v1/admin/auth/login { email, password }
    API->>RateLimiter: Check IP & endpoint attempt count
    RateLimiter-->>API: Allowed (< 5 attempts in 15m)
    API->>AuthService: Validate admin credentials
    AuthService->>DB: Query User where email = input.email
    DB-->>AuthService: Return User document (with argon2 hash & role)
    AuthService->>AuthService: Verify role === 'super_admin'
    AuthService->>AuthService: Verify Argon2id hash against plaintext password
    AuthService->>DB: Record successful login & write to AuditLog
    AuthService->>API: Generate signed JWT containing { id, role: 'super_admin' }
    API-->>Client: Set HttpOnly, Secure, SameSite=Lax cookie ("jwt_token") + 200 OK
    Client->>Client: Transition router state to /admin/dashboard
```

### 4.2 Financial Mutation & Audit Trail Flow (e.g., Adding Outside Expense)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Super Admin
    participant Client as Frontend Form
    participant Middleware as Auth & RBAC Middleware
    participant Zod as Zod Validation Middleware
    participant Controller as OutsideExpense Controller
    participant Service as Financial Service
    participant Audit as Audit Service
    participant DB as MongoDB Atlas

    Admin->>Client: Enters expense (e.g., ₹350 - Street Food)
    Client->>Middleware: POST /api/v1/admin/outside-expenses with HttpOnly Cookie
    Middleware->>Middleware: Verify JWT & Assert role === 'super_admin'
    Middleware->>Zod: Forward payload for schema validation
    Zod->>Zod: Validate title, amount, category, date, paymentMethod
    Zod->>Controller: Validated DTO
    Controller->>Service: createOutsideExpense(dto, adminUser, reqContext)
    Service->>DB: Insert OutsideExpense document
    DB-->>Service: Created document
    Service->>Service: Recalculate billing period total outside expense
    Service->>DB: Update MonthlyBillingPeriod aggregates
    Service->>Audit: createAuditEntry("CREATE", "outside_expense", id, adminUser, reqContext, null, newDoc)
    Audit->>DB: Insert AuditLog record
    Service-->>Controller: Return formatted response
    Controller-->>Client: 201 Created { success: true, data: expense }
    Client->>Client: TanStack Query invalidates cache & updates charts
```

### 4.3 Report Publication & Public Consumption Flow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Super Admin
    actor Visitor as Public Visitor
    participant API as Express API
    participant Service as Reporting Service
    participant DB as MongoDB Atlas

    Admin->>API: POST /api/v1/admin/billing-periods/2026-10/publish (Cookie Auth)
    API->>Service: setPublicationStatus("2026-10", true, adminId)
    Service->>DB: Update MonthlyBillingPeriod set isPublished=true, publishedAt=now
    Service->>DB: Insert AuditLog ("PUBLISH", "billing_period", "2026-10")
    API-->>Admin: 200 OK (Published)

    Note over Visitor, API: Later: Public Visitor visits dashboard or downloads report
    Visitor->>API: GET /api/v1/public/reports/monthly?period=2026-10
    API->>Service: getPublicMonthlyAggregate("2026-10")
    Service->>DB: Query MonthlyBillingPeriod where period="2026-10" AND isPublished=true
    DB-->>Service: Return published summary (scrubbed of private fields)
    Service-->>API: Public DTO { totals, hostelFee: 2600, messTotal, outsideBreakdown }
    API-->>Visitor: 200 OK (Public Summary)

    Visitor->>API: GET /api/v1/public/reports/pdf?period=2026-10
    API->>Service: generatePDFReport("2026-10", isPublic=true)
    Service->>DB: Assert isPublished === true
    Service->>Service: Render PDF stream (Accommodation vs Mess vs Outside breakdown)
    Service-->>API: Binary PDF Stream (Content-Type: application/pdf)
    API-->>Visitor: 200 OK (Downloads verified PDF)
```

---

## 5. Deployment Topology & Environments

```
                                  +-----------------------+
                                  |   DNS / Cloudflare    |
                                  +-----------------------+
                                         /         \
                      Frontend Traffic  /           \  API Traffic
                                       v             v
             +----------------------------+       +-----------------------------+
             |    Vercel Edge Network     |       |    Render Web Service       |
             |  (React Vite SPA Hosting)  |       |  (Node.js Express Server)   |
             |                            |       |                             |
             | - Serves index.html, JS/CSS|       | - Handles /api/v1/* routes  |
             | - Client-side SPA fallback |       | - Performs PDF/CSV streaming|
             | - HTTPS / TLS Termination  |       | - Runs Background Seeders   |
             | - Env: VITE_API_BASE_URL   |       | - Env: MONGODB_URI, JWT_KEY |
             +----------------------------+       +-----------------------------+
                                                                 |
                                                          TLS 1.3 Connection
                                                                 |
                                                                 v
                                                  +-----------------------------+
                                                  |    MongoDB Atlas Cluster    |
                                                  |  (M0 / Dedicated Cluster)   |
                                                  |                             |
                                                  | - Replica Sets (High Avail) |
                                                  | - Encrypted Storage Engine  |
                                                  | - Automated Daily Backups   |
                                                  | - Strict IP Access Control  |
                                                  +-----------------------------+
```

### Environment Configurations

| Environment Variable | Target | Purpose | Example / Format |
|---|---|---|---|
| `NODE_ENV` | Server | Runtime environment | `development` / `production` / `test` |
| `PORT` | Server | Express HTTP listen port | `5000` |
| `MONGODB_URI` | Server | Atlas connection string with replica set & TLS | `mongodb+srv://admin:***@cluster.mongodb.net/spend_tracker?retryWrites=true&w=majority` |
| `JWT_SECRET` | Server | 256-bit cryptographically secure secret | 64-character random hex string |
| `JWT_EXPIRES_IN` | Server | Token expiration duration | `7d` |
| `COOKIE_SECRET` | Server | Secret for signing session cookies | 64-character random hex string |
| `CLIENT_ORIGIN` | Server | Allowed CORS origin for browser requests | `https://student-spend-tracker.vercel.app` |
| `SUPER_ADMIN_EMAIL` | Server | Seed credentials for initial admin user | `admin@studenttracker.local` |
| `SUPER_ADMIN_PASSWORD` | Server | Seed password for initial admin user | Secure password hashed during seeding |
| `VITE_API_BASE_URL` | Client | API root address for Vite bundling | `https://student-spend-tracker-api.onrender.com/api/v1` |

---

## 6. Engineering Conventions & Code Organization

1. **No Giant Files**: Controllers are capped under 150 lines by delegating business logic to specific domain services.
2. **Explicit DTOs & Schema Parsing**: Every input parameter is parsed using Zod schemas (`safeParse`). Malformed payloads fail immediately with clean validation error structures.
3. **Consistent Response Envelope**:
   - Success: `{ "success": true, "data": ... , "meta": ... }`
   - Failure: `{ "success": false, "error": { "code": "RESOURCE_NOT_FOUND", "message": "...", "details": [...] } }`
4. **Standardized INR Formatting**: Frontend components consume a dedicated `@/utils/currency` helper wrapping `Intl.NumberFormat('en-IN')` ensuring no hardcoded dollar signs or missing Rupee symbols (₹).
