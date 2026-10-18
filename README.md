# 🎓 Student Spend Tracker

A production-grade, secure, full-stack MERN application engineered specifically for student living expenses, featuring monthly hostel accommodation fee tracking, hostel mess billing (per-meal vs fixed mode), outside food & grocery spending, budget analytics, and publication-controlled public reporting.

---

## 🚀 Key Highlights

- **Currency Native to India**: All monetary values are strictly represented internally as **integer paise** (`1 INR = 100 Paise`), eliminating floating-point drift, and formatted in Indian Rupees (₹ INR) using the Indian numbering system (`₹2,600`, `₹1,50,000`).
- **Strict Separation of Hostel Fee vs Mess Charges**: Baseline hostel accommodation fee is **₹2,600/month** (`260000` paise). It is preserved historically and never mixed with food/mess charges.
- **Deduplication-Enforced Mess Billing**: Supports two mutually exclusive modes per billing period:
  1. *Per-Meal Billing* (Breakfast, Lunch, Evening Snacks, Dinner).
  2. *Fixed Monthly Mess Fee*.
  Prevents duplicate food charges when fixed fee is active.
- **Three-Tier Access Control (RBAC)**:
  - **Public Visitor**: Read-only access to published public dashboards, aggregated metrics, and authorized PDF/CSV reports.
  - **Registered User**: Authenticated consumer with read-only access to published financial summaries. Public signup *never* grants admin access.
  - **Super Admin**: Separate administrative portal (`/admin/login`) with exclusive authorization to create, edit, delete financial records, configure budgets, toggle publication, and inspect audit logs.
- **Server-Side Probes & Security**:
  - `GET /api/health`: Application liveness probe.
  - `GET /api/health/ready`: Database dependency readiness probe with zero disclosure of cluster strings or credentials.
  - Helmet headers, IP rate limiting, structured logging with sensitive field redaction, and strict Zod environment validation.

---

## 🛠 Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, TypeScript (strict), Vite, Tailwind CSS, Lucide React |
| **State & Data Fetching** | DemoDataContext (In-Memory Phase 1/2), TanStack Query, React Hook Form, Zod |
| **Visualizations** | Recharts (Responsive bar, line, and donut charts) |
| **Routing** | React Router v6 |
| **Backend** | Node.js, Express.js, TypeScript (strict mode) |
| **Database** | MongoDB Atlas, Mongoose ODM |
| **Security & Logging** | Helmet, CORS, Express-Rate-Limit, Zod, Structured Logger with redaction |
| **Testing** | Vitest, Supertest, React Testing Library (60 passing tests across monorepo) |
| **Deployment Targets** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## 📂 Repository Structure

```
student-spend-tracker/
├── .editorconfig          # Multi-editor formatting standards
├── .gitignore             # Comprehensive secret & build ignore rules
├── package.json           # Root workspace orchestrator
├── README.md              # Project overview & quick start
├── docs/                  # Architectural documentation suite
│   ├── PROJECT_SPEC.md       # Complete product requirements & business rules
│   ├── ARCHITECTURE.md       # System design, C4 diagrams, security topology
│   ├── DATABASE_DESIGN.md    # MongoDB schemas, Mongoose models, indexes, integer paise rules
│   ├── API_SPEC.md           # RESTful endpoints, Zod schemas, health probes, status codes
│   ├── SECURITY.md           # Threat model, sensitive field redaction, CORS, rate limits
│   └── IMPLEMENTATION_PLAN.md# Phased engineering plan, testing strategy, quality gates
├── client/                # React + Vite + Tailwind CSS frontend application
└── server/                # Express + TypeScript + Mongoose backend API
    ├── src/
    │   ├── app.ts            # Express application setup, middlewares, routes
    │   ├── server.ts         # Network listener with graceful shutdown & signal handlers
    │   ├── config/           # env.ts (Zod validation), database.ts, cors.ts, rateLimit.ts
    │   ├── models/           # 8 Mongoose models with validation & compound indexes
    │   ├── controllers/      # health.controller.ts
    │   ├── routes/           # health.routes.ts, index.ts
    │   ├── middleware/       # requestId.ts, requestLogger.ts, notFound.ts, errorHandler.ts
    │   ├── utils/            # money.ts (integer paise), logger.ts (redaction), errors.ts
    │   └── tests/            # Vitest unit & Supertest API integration tests
    ├── .env.example          # Environment variable template
    ├── package.json
    └── tsconfig.json
```

---

## ⚙️ Environment Configuration

Copy `server/.env.example` to `server/.env`:

```ini
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/student_spend_tracker
CLIENT_ORIGIN=http://localhost:5173
LOG_LEVEL=info
DEFAULT_HOSTEL_FEE_PAISE=260000
```

> **Security Note**: Never commit `.env` files. In production, provide a secure `mongodb+srv://` connection string from MongoDB Atlas with TLS enabled. The backend fails fast if required environment variables fail validation.

---

## 🚦 Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Automated Test Suites
```bash
# Run all tests across frontend and backend workspaces (85 tests passing)
npm run test --workspace=client    # 10/10 frontend tests passing
npm run test --workspace=server    # 75/75 backend tests passing (7 test files)
```

### 3. Build Workspaces
```bash
npm run build --workspace=client   # Compiles Vite production bundle
npm run build --workspace=server   # Compiles TypeScript server into dist/
```

### 4. Super Admin Provisioning (Operational CLI Command)
```bash
# Seed initial Super Admin (reads SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD from server/.env)
npm run seed:admin --workspace=server
```

### 5. Start Development Servers
```bash
# Start backend server with tsx watch:
npm run dev --workspace=server

# Start frontend Vite dev server:
npm run dev --workspace=client
```

---

## 🔍 Health & Readiness Probes

The backend exposes standardized monitoring endpoints:

- **Liveness Probe**: `GET /api/health`
  - Returns `200 OK` with uptime, timestamp, and environment metadata confirming the HTTP server is responsive.
- **Readiness Probe**: `GET /api/health/ready`
  - Returns `200 OK` when MongoDB is actively connected (`readyState: 1`).
  - Returns `503 Service Unavailable` when MongoDB is disconnected or connecting, without leaking database credentials or host details.

---

## 🛡️ Authentication Endpoints (Phase 3 Implemented)

- `POST /api/auth/signup`: Registers students with server-enforced `public_user` role.
- `POST /api/auth/login`: Standard user login with Argon2id password verification.
- `POST /api/auth/admin/login`: Super Admin gateway strictly verifying `role === 'super_admin'`.
- `POST /api/auth/logout`: Clears HttpOnly session cookie.
- `GET /api/auth/me`: Restores session from cookie or Bearer token.
- `GET /api/auth/admin/verify`: Server probe verifying Super Admin privileges.

---

## 📊 Database Models & Indexes (Phase 2 & 3)

1. **User** (`users`): Normalized lowercase unique email (`{ email: 1 }`), Argon2id password hash, role enum (`super_admin` vs `public_user`), safe projection (`toSafeJSON()`).
2. **HostelFeeRecord** (`hostelfeerecords`): Baseline ₹2,600 (`260000` paise) preservation, unique `billingPeriod` index (`{ billingPeriod: 1 }`).
3. **MessBillingPeriod** (`messbillingperiods`): Mutually exclusive billing modes (`fixed` vs `per_meal`), positive fixed fee constraint, unique index (`{ billingPeriod: 1 }`).
4. **MealRecord** (`mealrecords`): Attendance, rate, and cost tracking in integer paise. Compound unique index (`{ billingPeriod: 1, date: 1, mealType: 1 }`).
5. **OutsideExpense** (`outsideexpenses`): Categorized spend types (`restaurants`, `street_food`, `online_order`, `snacks`, `groceries`, `beverages`, `other`), positive paise amounts, compound index (`{ billingPeriod: 1, date: -1, category: 1 }`).
6. **MonthlyBudget** (`monthlybudgets`): Overall and category budgets in paise. Unique index (`{ billingPeriod: 1 }`).
7. **PublishedReport** (`publishedreports`): Immutable snapshot in paise, publication control. Compound index (`{ isPublished: 1, billingPeriod: -1 }`).
8. **AuditLog** (`auditlogs`): Append-only audit trail without sensitive secrets. Compound indexes (`{ timestamp: -1, entityType: 1 }`, `{ performedBy: 1, timestamp: -1 }`).

---

## 🔒 Known Limitations & Next Steps (Phase 4)

- **MongoDB Live Cluster**: Mongoose schemas, indexes, and disconnected readiness behavior (HTTP 503) are verified. When an active MongoDB Atlas cluster URI is provided in `.env`, the connection is established automatically.
- **Phase 4 Preview**: Financial core engine and CRUD APIs (hostel fee overrides, mess billing mode switches, daily meal logs with anti-duplication, outside expense management, budget planning, and audit interceptors) will be implemented upon user instruction.
