# ExpenseHub

> **Live App:** https://yourexphub.vercel.app/  
> **Personal Hostel & Living Expense Tracker** for **Nikhil Agrahari**  
> **Residence:** Ahilya Sadan, Dayal Residency, Lucknow · **Room Plan:** Payable Room (`₹2,600 / month`) · **Currency:** INR (`₹`)

ExpenseHub tracks daily **mess meals**, **outside spending**, and **monthly room fees** in one place — with a **read-only public view** for anyone to check dining/outside totals, and a **private admin console** for managing everything securely.

---

## System Architecture at a Glance

```mermaid
flowchart LR
  Public["Public Visitor (/, /dashboard, /calendar)"] --> Client["React + Vite App (Vercel)"]
  Admin["Admin Console (/admin/*, /reports)"] --> Client

  Client -- "1. Instant read: React Query + localStorage" --> Client
  Client -- "2. REST API (HTTPS + Cookies)" --> Server["Node + Express API (Render)"]
  Client <-- "3. Live updates: Socket.IO WebSocket" --> Server

  Server -- "Cache hit: RAM TTL Cache" --> Server
  Server -- "Cache miss: Parallel .lean() queries" --> DB["MongoDB Atlas (Integer Paise)"]
```

---

## Use Case Diagram (Who Can Do What)

```mermaid
flowchart LR
  Public(("Public Visitor"))
  Admin(("Admin - Nikhil Agrahari"))

  subgraph System["ExpenseHub System"]
    UC1(["View Mess and Outside Totals"])
    UC2(["View Read-Only Meal Calendar"])
    UC3(["Receive Public Real-Time Updates"])

    UC4(["Admin Sign In via JWT Cookie"])
    UC5(["Manage Hostel Stay and Room Fee"])
    UC6(["Log Meals and Shared Plates"])
    UC7(["Log and Filter Outside Expenses"])
    UC8(["Set Monthly Budgets"])
    UC9(["Publish and Export CSV or PDF Reports"])
  end

  Public --> UC1
  Public --> UC2
  Public --> UC3

  Admin --> UC4
  Admin --> UC5
  Admin --> UC6
  Admin --> UC7
  Admin --> UC8
  Admin --> UC9
```

---

## UML Class & State Diagrams

### Domain Model (UML Class Diagram)

```mermaid
classDiagram
  class SystemSettings {
    +String hostelName
    +String institutionName
    +Number defaultHostelFeePaise
    +String financialStartDate
  }

  class HostelStay {
    +String stayId
    +String memberId
    +String joinedOn
    +String status
  }

  class HostelFeeRecord {
    +String billingPeriod
    +Number amountPaise
    +String status
    +String remarks
  }

  class MessBillingPeriod {
    +String billingPeriod
    +String billingMode
    +Number totalCalculatedMessExpensePaise
  }

  class MealRecord {
    +String billingPeriod
    +String date
    +String mealType
    +Number ratePaise
    +Boolean attended
    +Number costPaise
  }

  class OutsideExpense {
    +String title
    +Number amountPaise
    +String category
    +String date
    +String billingPeriod
  }

  class MonthlyBudget {
    +String billingPeriod
    +Number totalBudgetPaise
    +Object categoryBudgetsPaise
  }

  class PublishedReport {
    +String billingPeriod
    +Boolean isPublished
    +Number version
    +Date publishedAt
  }

  SystemSettings "1" --> "1" HostelStay : configures default residence
  HostelStay "1" --> "0..*" HostelFeeRecord : monthly 2600 INR room fee
  MessBillingPeriod "1" --> "0..*" MealRecord : aggregates per-meal totals
  MessBillingPeriod "1" ..> "1" PublishedReport : feeds monthly report
  HostelFeeRecord "1" ..> "1" PublishedReport : feeds monthly report
  OutsideExpense "0..*" ..> "1" PublishedReport : feeds monthly report
  MonthlyBudget "0..1" ..> "1" PublishedReport : tracks utilization
```

### Report Publication Lifecycle (UML State Diagram)

```mermaid
stateDiagram-v2
  [*] --> Draft : "Monthly entries recorded"
  Draft --> Published : "Admin publishes statement"
  Published --> Stale : "New meal, expense, or fee edited"
  Stale --> Published : "Admin republishes updated snapshot"
  Published --> Draft : "Admin unpublishes statement"
  Stale --> Draft : "Admin unpublishes statement"
```

---

## Workflow Guide — What Happens & How It Works

### 1. Fast Page Load Workflow (Why Pages Open Instantly)

When you open the home page or switch between **Overview** and **Meal Calendar**, ExpenseHub avoids waiting 4–5 seconds every time using **3 layers of caching**:

```mermaid
sequenceDiagram
  actor User as Browser (React)
  participant Cache as Browser Cache (RAM + localStorage)
  participant API as Backend Server (Node RAM Cache)
  participant DB as MongoDB Atlas

  User->>Cache: Open Home / Dashboard / Calendar
  Cache-->>User: Show saved snapshot immediately
  User->>API: Background check for fresh data
  alt Data already in Node RAM Cache
    API-->>User: Instant response (0 DB queries)
  else Cache expired or first load
    API->>DB: Run all queries in parallel (.lean)
    DB-->>API: Integer paise results
    API-->>Cache: Save fresh copy in Node + Browser cache
    Cache-->>User: Quietly update screen if changed
  end
```

**In plain words:**
1. **First millisecond:** React shows the last saved snapshot from your browser (`localStorage` + React Query RAM).
2. **In the background:** It asks the backend for any new updates.
3. **Smart backend cache:** If the server recently calculated this month's totals, it replies straight from Node memory (`serverCache`) without hitting MongoDB again.
4. **Parallel cold load:** When a fresh calculation is needed, queries run in parallel (`Promise.all`) with `.lean()` instead of waiting one-by-one.

---

### 2. Real-Time Update Workflow (How Socket.IO Keeps Screens Live)

Whenever you add a meal, log outside spending, update room fees, or publish a report in the **Admin Console**, every open tab updates automatically:

```mermaid
sequenceDiagram
  actor Admin as Admin Console
  participant Server as Express + Socket.IO
  participant PublicTab as Open Public Tabs
  participant AdminTab as Open Admin Tabs

  Admin->>Server: Save Meal / Expense / Fee / Report
  Server->>Server: Save to MongoDB + clear RAM cache
  alt Public-safe change (meal, outside expense, publish)
    Server-->>PublicTab: Emit event (e.g. meal:updated)
    Server-->>AdminTab: Emit event
  else Private change (room fee, budget, hostel stay)
    Server-->>AdminTab: Emit event to authenticated room only
  end
  PublicTab->>Server: Auto-refresh active view
  AdminTab->>Server: Auto-refresh active view
```

**In plain words:**
- **No manual refresh needed:** Open pages listen via [client/src/lib/socket.ts](client/src/lib/socket.ts) and automatically re-fetch fresh totals ~120ms after an update arrives.
- **Privacy built into Socket.IO:** Public visitors join the `public` room and only hear about meals, outside expenses, and report status. Private updates (`hostel-fees:updated`, `budgets:updated`) are sent strictly to the `authenticated` admin room ([server/src/socket.ts](server/src/socket.ts)).

---

### 3. Privacy Workflow (Public View vs Personal Admin)

This project is designed for **personal use** while still allowing a **clean public link**:

| Feature | Public Visitor (`/`, `/dashboard`, `/calendar`) | Admin (`/admin/*`, `/reports`) |
|---|---|---|
| **Mess Dining Totals & Daily Meal Calendar** | Visible (Read-only, current month) | Full Edit (Per-Meal / Fixed Mode, date splits) |
| **Outside Spending & Category Breakdown** | Visible (Read-only totals) | Full Create / Edit / Delete |
| **Hostel Stay (Ahilya Sadan, Lucknow)** | Hidden | View & Edit ([AdminStaysPage.tsx](client/src/pages/admin/AdminStaysPage.tsx)) |
| **Hostel Room Fee (`₹2,600` Payable Room)** | Hidden (`0` / stripped by API) | Full Monthly Ledger ([HostelFeeManagementPage.tsx](client/src/pages/admin/HostelFeeManagementPage.tsx)) |
| **Monthly Budgets & Utilization** | Hidden | Full Budget Limits & Tracking |
| **Reports & CSV / PDF Exports** | Hidden | Preview, Publish, Export CSV & PDF |
| **Student Sign-Up & Payment Collection** | Removed | Removed (Personal single-owner mode) |

---

### 4. Daily Monthly Usage Flow (How to Use It Day-to-Day)

```mermaid
flowchart TD
  A["1. Daily Mess Log (/calendar or /admin/mess)"] --> B["2. Outside Spending (/admin/expenses)"]
  B --> C["3. Room Fee & Stay (/admin/hostel-fees & /admin/stays)"]
  C --> D["4. Budgets & Reports (/admin/budgets & /admin/reports)"]
```

1. **Log Meals Daily:** Record Breakfast (`₹50` / shared) and Dinner (`₹70` / shared) on the Meal Calendar or use Quick Logger.
2. **Log Outside Expenses:** Record chai, snacks, online orders, or groceries with category tags.
3. **Track Hostel Room Fee:** Monthly baseline for **Ahilya Sadan, Dayal Residency, Lucknow** stays tracked separately at **`₹2,600 / month`** (`260000` paise) so accommodation never mixes with food totals.
4. **Review & Export:** Check budget limits in `/admin/budgets`, then export clean CSV/PDF monthly statements or publish the month's overview in `/admin/reports`.

---

## Core Design Rules

- **Exact Money Math (Paise):** Every rupee value is stored as an integer in paise (`₹2,600` = `260000`), preventing JavaScript decimal rounding bugs like `0.1 + 0.2 !== 0.3`.
- **Automatic Personal Startup Defaults:** On a clean database, [personalBootstrap.service.ts](server/src/services/personalBootstrap.service.ts) initializes **Nikhil Agrahari**, **Ahilya Sadan, Dayal Residency, Lucknow**, **Payable Room**, and **`₹2,600/month`** defaults automatically.
- **Security Hardening:** Argon2id password hashing, JWT + `HttpOnly` cookies, Helmet security headers, rate limiting, strict CORS origin allowlisting, and CSRF origin checks.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router v6, TanStack Query, Recharts, Lucide React, Socket.IO Client |
| **Backend** | Node.js (`>=20`), Express 4, TypeScript, Mongoose 8, Socket.IO, Argon2, JWT, Helmet, CORS, Rate Limit, Zod, PDFKit, CSV-Stringify |
| **Database** | MongoDB / MongoDB Atlas |
| **Deployment** | Vercel (Frontend SPA) · Render (Node + Socket.IO Server) |

---

## Project Structure

```text
ExpenseHub/
├── client/                         # React + Vite frontend
│   └── src/
│       ├── App.tsx                 # QueryClient + Auth + RealtimeLedgerBridge
│       ├── router.tsx              # Public routes + AdminGuard protected routes
│       ├── lib/
│       │   ├── queryClient.ts      # React Query RAM cache + localStorage snapshots
│       │   ├── ledgerQueries.ts    # Overview & Meal Calendar fetch/cache helpers
│       │   └── socket.ts           # Guest + ticketed Socket.IO auto-sync
│       ├── context/                # AuthContext, DemoDataContext, ThemeContext
│       ├── components/             # Layouts, Recharts charts, UI primitives, quick logger
│       └── pages/
│           ├── LandingPage.tsx
│           ├── PublicDashboardPage.tsx
│           ├── CalendarPage.tsx
│           ├── PublicReportsPage.tsx
│           ├── auth/AdminLoginPage.tsx
│           └── admin/              # AdminDashboard, HostelFees, Mess, OutsideSpending,
│                                   # AdminStays, Budgets, AdminReports, AuditLogs, Settings
└── server/                         # Express + TypeScript backend
    └── src/
        ├── server.ts               # Startup DB connect, admin + personal bootstrap, Socket.IO
        ├── app.ts                  # Security middleware, CSRF origin guard, API routes
        ├── socket.ts               # Public & authenticated Socket.IO rooms + broadcasts
        ├── config/                 # env (Zod), database, cors, rateLimit
        ├── controllers/            # public, analytics, mess, outsideExpense, hostelFee, budget, report, auth
        ├── services/               # analytics, personalBootstrap, mealDay, mess, outsideExpense, hostelFee, budget, report
        ├── models/                 # Mongoose schemas (integer paise invariants)
        └── utils/                  # memoryCache, csvGenerator, pdfGenerator, money, date, errors, logger
```

---

## Local Setup & Commands

### 1. Install Dependencies
```bash
npm install
```

### 2. Environment Variables

**`server/.env`**
```ini
NODE_ENV=development
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/student_spend_tracker
CLIENT_ORIGIN=http://localhost:5173
ALLOW_VERCEL_PREVIEWS=true
ALLOW_PUBLIC_SIGNUP=false
APP_TIMEZONE=Asia/Kolkata
DEFAULT_HOSTEL_FEE_PAISE=260000

JWT_SECRET=replace-with-secure-random-32-char-secret
COOKIE_SECRET=replace-with-secure-random-16-char-cookie-secret
COOKIE_NAME=sst_auth_token

SUPER_ADMIN_EMAIL=your-admin-email@example.com
SUPER_ADMIN_PASSWORD=YourStrongPassword123!
SUPER_ADMIN_NAME=Nikhil Agrahari
```

**`client/.env`**
```ini
VITE_API_BASE_URL=http://localhost:5001/api
```

### 3. Run Locally
```bash
# Terminal 1: Backend API + Socket.IO
npm run dev --workspace=server

# Terminal 2: Frontend App (http://localhost:5173)
npm run dev --workspace=client
```

### 4. Build & Test
```bash
npm run build --workspace=server
npm run build --workspace=client

npm test --workspace=server
npm test --workspace=client
```

---

## Deployment Checklist

- **MongoDB Atlas:** Create a database user and allow Render IPs under **Network Access**.
- **Render (Backend):** Root directory `server`, build `npm install --include=dev && npm run build`, start `npm run start`, health check `/health`. Set `CLIENT_ORIGIN` to your Vercel URL so both REST and WebSocket connections succeed.
- **Vercel (Frontend):** Root directory `client`, preset `Vite`, build `npm run build`, output `dist`, and set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`.
