# Edu Ledger

A production-ready full-stack MERN + TypeScript platform for student hostel accommodation, mess dining, daily living expenses, budgets, and transparent monthly financial statements.

Visitors get a clean, read-only **User View** overview (`/`, `/dashboard`, `/reports`) with direct CSV and PDF statement downloads (no login required, no admin redirect). All data creation, editing, publishing, and user/audit governance live behind a protected **Admin-only Console** (`/admin/login`).

---

## Key Capabilities

- **Integer Paise Precision (`INR`)**: Every rupee amount is stored and calculated in integer paise (`1 INR = 100 Paise`) to avoid floating-point rounding drift and formatted consistently in `₹` (`tabular-nums`).
- **Hostel Accommodation Ledger**: Fixed baseline room rent of **₹2,600/month** (`DEFAULT_HOSTEL_FEE_PAISE=260000`), tracked independently from dining and outside spending with `pending`, `paid`, and `waived` states.
- **Flexible Mess Dining & Plate Sharing**:
  - Supports **Per-Meal** billing and **Fixed Monthly** billing modes per cycle without double-counting charges.
  - Supports single & shared plate calculations (**Breakfast**: `₹50` single / `₹25` for 2-person share; **Dinner**: `₹70` daily / `₹35` for 2-person share / 3-person share options) plus 6-plate daily meal calendar management.
- **Voice-Assisted & Quick Daily Expense Logging**: Embedded Web Speech command parser (`VoiceCommandBar`) and quick daily logger for mess meals and outside living expenses (street food, online delivery, groceries, travel, miscellaneous).
- **Read-Only User View & Redirect-Free Exports**:
  - Public routes (`/`, `/dashboard`, `/reports`, `/calendar`, `/payments`) expose sanitized totals, cost-center charts, and downloadable statements without leaking admin emails or internal controls.
  - Direct CSV (`EduLedger-YYYY-MM.csv`) and PDF (`EduLedger-YYYY-MM.pdf`) downloads work straight from public pages with CSV formula-injection protection.
- **Admin-Only Security Model**:
  - Public self-registration and non-admin student login are disabled by default (`ALLOW_PUBLIC_SIGNUP=false`); `/login` and `/signup` redirect directly to `/admin/login`.
  - Argon2id password hashing, JWT tokens + `HttpOnly` cookies (`SameSite=None; Secure` in production for Vercel ↔ Render), `helmet`, rate limiting, CSRF origin checks, and automatic first-boot Super Admin provisioning.
- **Realtime Sync & PWA Support**: Socket.IO live workspace broadcasts, offline/install banners, and manifest + service worker headers.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router v6, TanStack Query, React Hook Form, Zod, Recharts, Lucide React, Socket.IO Client |
| **Backend** | Node.js (`>=20.0.0`), Express 4, TypeScript, Mongoose 8, Socket.IO, Argon2, JSON Web Token, Helmet, CORS, Express Rate Limit, PDFKit, CSV-Stringify, Zod |
| **Database** | MongoDB Atlas / MongoDB (integer paise schema invariants + automated indexing) |
| **Testing** | Vitest, Supertest, Testing Library (`17` server test files / `161` tests, `5` client test files / `17` tests) |
| **Deployment** | Vercel (Frontend SPA) · Render (Node Web Service) · MongoDB Atlas |

---

## Project Structure

```text
edu-ledger/
├── .editorconfig                 # Consistent editor formatting rules
├── .gitignore                    # Secret (.env), build, and cache exclusions
├── package.json                  # Monorepo workspaces & root scripts (Node >=20, npm >=10)
├── render.yaml                   # Render Blueprint backend configuration
├── vercel.json                   # Root Vercel settings
├── README.md                     # Project overview, architecture & deployment guide
├── docs/                         # Specification & security docs
│   ├── PROJECT_SPEC.md
│   ├── ARCHITECTURE.md
│   ├── DATABASE_DESIGN.md
│   ├── API_SPEC.md
│   ├── SECURITY.md
│   ├── SECURITY_AUDIT.md
│   └── IMPLEMENTATION_PLAN.md
│
├── client/                       # React + Vite + Tailwind CSS Frontend (Workspace)
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vite.config.ts
│   ├── vercel.json               # SPA rewrites & PWA service-worker headers
│   ├── public/                   # manifest.webmanifest, sw.js, icons
│   └── src/
│       ├── App.tsx
│       ├── main.tsx
│       ├── router.tsx            # Public User View + AdminGuard protected routes
│       ├── index.css             # Minimal light paper palette (#FAFAFA / #FFFFFF)
│       ├── components/
│       │   ├── admin/            # LiveSettingsPanel, RoomRegistryPanel, SettlementPanel, StudentRosterPanel, UnifiedFinanceCard
│       │   ├── charts/           # CategoryBreakdownBarChart, DailyExpenseTrendChart, ExpenseDistributionDonutChart, MonthOverMonthComparisonChart
│       │   ├── features/         # DailyExpenseQuickLogger, VoiceCommandBar
│       │   ├── layout/           # AdminLayout (static sidebar + header), PublicLayout, PageHeader
│       │   ├── mess/             # PlateSharingModal
│       │   ├── pwa/              # PwaStatusBanners
│       │   └── ui/               # Button, ConfirmDialog, CurrencyDisplay, EmptyState, Input, LoadingState, Modal, MonthSelector, PrototypeBanner, Select, StatCard, StatusBadge, ThemeToggle, ToastContainer
│       ├── context/              # AuthContext, DemoDataContext, ThemeContext
│       ├── lib/                  # socket.ts
│       ├── pages/
│       │   ├── LandingPage.tsx
│       │   ├── PublicDashboardPage.tsx
│       │   ├── PublicReportsPage.tsx
│       │   ├── CalendarPage.tsx
│       │   ├── PaymentsPage.tsx
│       │   ├── RoomFeesPage.tsx          # AdminGuard protected
│       │   ├── SharedExpensesPage.tsx    # AdminGuard protected
│       │   ├── MyStayPage.tsx            # AdminGuard protected
│       │   ├── UnauthorizedPage.tsx
│       │   ├── NotFoundPage.tsx
│       │   ├── auth/             # AdminLoginPage (/admin/login)
│       │   └── admin/            # AdminDashboardPage, HostelFeeManagementPage, MessManagementPage, OutsideSpendingPage, AdminStaysPage, BudgetManagementPage, AdminReportsPage, UserManagementPage, AuditLogsPage, SettingsPage
│       ├── services/             # apiClient.ts, mockData.ts
│       ├── utils/                # currency.ts, plates.ts, voiceCommandParser.ts
│       └── test/                 # Vitest + React Testing Library specs (5 files, 17 tests)
│
└── server/                       # Express + TypeScript + Mongoose Backend (Workspace)
    ├── .env.example              # Environment variable template
    ├── package.json
    ├── tsconfig.json
    └── src/
        ├── app.ts                # Express app: helmet, cors, rate-limit, CSRF guard, routes
        ├── server.ts             # Startup DB connect, auto super-admin seed, Socket.IO & shutdown
        ├── socket.ts             # Socket.IO server & ticket authentication
        ├── config/               # env.ts (Zod schema), database.ts, db.ts, cors.ts, rateLimit.ts
        ├── controllers/          # analytics, auditLog, auth, budget, health, hostelFee, mess, outsideExpense, public, report, user
        ├── middleware/           # auth.middleware, errorHandler, notFound, requestId, requestLogger, validateRequest
        ├── models/               # 17 Mongoose schemas + index.ts barrel
        ├── routes/               # auth, public, health, students, meal-days, room-fees, expenses, stays, payments, settlements, finance, settings, push, admin/*
        ├── scripts/              # seedSuperAdmin.ts, resetSuperAdmin.ts, backupDatabase.ts, restoreDatabase.ts, verifyIndexes.ts, verifyData.ts
        ├── services/             # analytics, auth, budget, expenseSplit, hostelFee, mealDay, mess, messSettlement, outsideExpense, plateAllocation, report, roomRegistry, sharedExpense, stay, student, studentResolver, systemSettings, unifiedFinance, user, auditLog
        ├── types/                # Shared TypeScript interfaces
        ├── utils/                # csvGenerator.ts, pdfGenerator.ts, money.ts, currency.ts, date.ts, errors.ts, financialTransaction.ts, logger.ts, studentId.ts
        ├── validators/           # Zod request schemas for auth, budgets, financial inputs, reports, users, audit logs
        └── tests/                # Vitest + Supertest integration & unit suites (17 files, 161 tests)
```

---

## Database Collections

All schemas live in `server/src/models/`:

- **Core Expense Ledger**: `users` (`User`), `auditlogs` (`AuditLog`), `hostelfeerecords` (`HostelFeeRecord`), `messbillingperiods` (`MessBillingPeriod`), `mealrecords` (`MealRecord`), `outsideexpenses` (`OutsideExpense`), `monthlybudgets` (`MonthlyBudget`), `publishedreports` (`PublishedReport`), `system_settings` (`SystemSettings`).
- **Dining Calendar, Splits, Room Fees, Stays & Notifications**: `meal_days` (`MealDay`), `students` (`Student`), `student_audit_events` (`StudentAuditEvent`), `mess_payments` / `payment_settings` / `monthly_settlements` (`MessPayment`), `expenses` / `expense_reimbursements` (`SharedExpense`), `room_members` / `room_stays` / `room_charges` / `room_payments` (`RoomRegistry`), `hostel_stays` / `hostel_deposit_transactions` / `hostel_clearances` (`HostelStay`), `reminder_settings` / `push_subscriptions` (`ReminderPush`).

> In production (`NODE_ENV=production`), `autoIndex` is disabled so MongoDB Atlas only creates collections when records are actually written.

---

## Environment Variables

### Backend (`server/.env`)
Copy `server/.env.example` to `server/.env`:

```ini
NODE_ENV=development
PORT=5001
MONGODB_URI=mongodb://127.0.0.1:27017/student_spend_tracker
CLIENT_ORIGIN=http://localhost:5173
ALLOW_VERCEL_PREVIEWS=true
ALLOW_PUBLIC_SIGNUP=false
APP_TIMEZONE=Asia/Kolkata
MEAL_MAX_PHYSICAL_PLATES=4
LOG_LEVEL=info
DEFAULT_HOSTEL_FEE_PAISE=260000

JWT_SECRET=replace-with-a-secure-random-32-char-string-in-production!
JWT_EXPIRES_IN=7d
COOKIE_SECRET=replace-with-a-secure-random-16-char-cookie-secret!
COOKIE_NAME=sst_auth_token

# Initial / reset Super Admin credentials
SUPER_ADMIN_EMAIL=nikhilagrahari.admin@gmail.com
SUPER_ADMIN_PASSWORD=ChangeThisStrongAdminPass123!
SUPER_ADMIN_NAME=Nikhil Agrahari
```

### Frontend (`client/.env` for local or Vercel env vars)
```ini
VITE_API_BASE_URL=http://localhost:5001/api
```

> **Never commit `.env` files.** `.gitignore` blocks all `.env` / `*.env` files while keeping `.env.example`. Production startup rejects dev placeholder secrets in `JWT_SECRET` and `COOKIE_SECRET`.

---

## Local Development

### 1. Install Dependencies
```bash
npm install
```

### 2. Provision or Reset Your Admin Account
```bash
# Create initial Super Admin if none exists
npm run seed:admin --workspace=server

# Or update/reset existing Super Admin credentials from server/.env
npm run reset:admin --workspace=server
```
*(When the backend starts cleanly and no `super_admin` user exists in the connected database yet, `startServer()` also auto-provisions the admin user once using `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, and `SUPER_ADMIN_NAME`.)*

### 3. Run Development Servers
```bash
# Terminal 1: Backend API + Socket.IO (tsx watch)
npm run dev --workspace=server

# Terminal 2: Frontend Vite Dev Server (http://localhost:5173)
npm run dev --workspace=client
```

### 4. Build & Verify Tests
```bash
# Type-check & build both workspaces
npm run build --workspace=server
npm run build --workspace=client

# Run all automated tests
npm test --workspace=server    # 17 test files, 161 tests
npm test --workspace=client    # 5 test files, 17 tests
```

---

## Key API Endpoints

### Health & Metadata
- `GET /health` & `GET /api/health` — Liveness probe
- `GET /api/health/ready` — MongoDB connection readiness probe
- `GET /api` — API metadata & route map

### Authentication (`/api/auth`)
- `POST /api/auth/admin/login` — Admin sign-in (verifies `super_admin` or `admin` role)
- `POST /api/auth/logout` — Clears session cookie
- `GET /api/auth/me` & `GET /api/auth/admin/verify` — Restores and verifies session
- `POST /api/auth/signup` & `POST /api/auth/login` — Disabled (`403`) in production when `ALLOW_PUBLIC_SIGNUP=false`

### Public User View & Direct Exports (`/api/public`)
- `GET /api/public/overview?period=YYYY-MM` — Sanitized live monthly overview (no admin/user records exposed)
- `GET /api/public/overview/:billingPeriod/csv` — Direct `EduLedger-YYYY-MM.csv` download (no admin redirect)
- `GET /api/public/overview/:billingPeriod/pdf` — Direct `EduLedger-YYYY-MM.pdf` download (no admin redirect)
- `GET /api/public/dashboard` — Published dashboard snapshot summary
- `GET /api/public/reports` & `GET /api/public/reports/:billingPeriod(/pdf|/csv)` — Published monthly statements

### Admin Management (`/api/admin/*`)
- `/api/admin/analytics/*` — Dashboard KPIs, observations, publish/unpublish toggles
- `/api/admin/hostel-fees/*` — Baseline ₹2,600 fee management & rate schedules
- `/api/admin/mess/*` — Billing modes (`per_meal` / `fixed`), daily breakfast/dinner records
- `/api/admin/outside-expenses/*` — Outside snacks, food, delivery, groceries & utilities
- `/api/admin/budgets/*` — Monthly total and category budget ceilings
- `/api/admin/reports/*` — Snapshot generation, publication, stale checks, PDF/CSV previews
- `/api/admin/users/*` — User inspection, suspend/activate, session revocation
- `/api/admin/audit-logs/*` — Immutable filterable security & mutation audit logs

Plus extended feature routes for `/api/students`, `/api/meal-days`, `/api/room-fees`, `/api/expenses`, `/api/stays`, `/api/payments`, `/api/settlements`, `/api/finance`, `/api/settings/system`, `/api/settings/reminders`, and `/api/push`.

---

## Production Deployment (MongoDB Atlas + Render + Vercel)

### 1. MongoDB Atlas
1. Create or resume an **M0** cluster and database user with `readWrite` permission on `student_spend_tracker`.
2. Under **Security → Network Access**, add **`0.0.0.0/0`** (*Allow Access from Anywhere*) so Render's dynamic IPs can connect.
3. Format your connection string (URL-encoding any special characters in the password):
   ```text
   mongodb+srv://<username>:<encoded-password>@<cluster-host>/student_spend_tracker?retryWrites=true&w=majority
   ```

### 2. Render (Backend Web Service)
Configured in [render.yaml](render.yaml):
- **Runtime**: `Node` (Node `>=20.0.0`, e.g. `NODE_VERSION=20.18.0`)
- **Root Directory**: `server`
- **Build Command**: `npm install --include=dev && npm run build`
- **Start Command**: `npm run start` (`node dist/server.js`)
- **Health Check Path**: `/health`
- **Required Environment Variables**:
  - `NODE_ENV=production`
  - `PORT=10000`
  - `MONGODB_URI=<your-atlas-uri>`
  - `CLIENT_ORIGIN=https://<your-vercel-app>.vercel.app`
  - `ALLOW_VERCEL_PREVIEWS=true`
  - `ALLOW_PUBLIC_SIGNUP=false`
  - `JWT_SECRET=<32+-char-random-secret>`
  - `COOKIE_SECRET=<16+-char-random-secret>`
  - `COOKIE_NAME=sst_auth_token`
  - `DEFAULT_HOSTEL_FEE_PAISE=260000`
  - `SUPER_ADMIN_EMAIL=<your-admin-email>`
  - `SUPER_ADMIN_PASSWORD=<your-admin-password>`
  - `SUPER_ADMIN_NAME=<your-name>`

### 3. Vercel (Frontend SPA)
- **Root Directory**: `client`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build` (`tsc -b && vite build`)
- **Output Directory**: `dist`
- **Environment Variable**:
  - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api`
- `client/vercel.json` automatically configures SPA rewrites and PWA service-worker headers.

---

## Troubleshooting

- **MongoDB Atlas connection timeout on Render**: Ensure `0.0.0.0/0` is **Active** under Atlas **Network Access**, your cluster is not paused, and special characters in `MONGODB_URI` passwords are URL-encoded.
- **Invalid admin credentials after deploying**: If an older `super_admin` record already existed in MongoDB before updating `SUPER_ADMIN_EMAIL`/`SUPER_ADMIN_PASSWORD`, run `npm run reset:admin --workspace=server` locally with your Atlas `MONGODB_URI` in `server/.env`.
- **CORS rejection**: Ensure `CLIENT_ORIGIN` on Render matches your Vercel domain (`https://myeduledger.vercel.app`).
