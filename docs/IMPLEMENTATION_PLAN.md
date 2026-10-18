# Implementation Plan & Testing Strategy: Student Spend Tracker

## 1. Master Phase Roadmap Overview

The Student Spend Tracker development lifecycle is divided into sequential, gated phases. Each phase has concrete deliverables, automated verification steps, and quality gates that must be satisfied before moving to the next.

```mermaid
flowchart TD
    P0[Phase 0: Project Foundation & Architecture] --> P1[Phase 1: Monorepo Scaffold & Tooling]
    P1 --> P2[Phase 2: Database Schemas, Security & Seeders]
    P2 --> P3[Phase 3: Financial Core Engine & Admin Backend]
    P3 --> P4[Phase 4: Server-Side Reporting & Export Engine]
    P4 --> P5[Phase 5: Frontend Design System & Public Experience]
    P5 --> P6[Phase 6: Super Admin Management Portal]
    P6 --> P7[Phase 7: Automated Testing & Security Hardening]
    P7 --> P8[Phase 8: Production Deployment & Verification]
```

---

## 2. Phase-by-Phase Execution Plan

### Phase 0: Project Foundation & Architecture (Current Phase)
- **Status**: Completed / Ready for Gate Sign-off
- **Deliverables**:
  - `README.md`, `.gitignore`, `.editorconfig`, root `package.json` workspaces.
  - Complete architecture specifications: `docs/PROJECT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/API_SPEC.md`, `docs/IMPLEMENTATION_PLAN.md`.
  - Defined directory structure for `client/` and `server/`.
- **Quality Gate**:
  - All documentation files cross-reference consistently.
  - Default ₹2,600 hostel fee is strictly segregated from mess charges.
  - Role hierarchy (Public, Registered User, Super Admin) fully defined.

---

### Phase 1: Complete Frontend Architecture & UI Implementation
- **Status**: Completed & Verified (Commit `cb72306`)
- **Deliverables**:
  - `client/`: Complete modern dark dashboard SPA built with React 18, Vite, TypeScript (strict), Tailwind CSS, React Router, Lucide React, and Recharts.
  - Route tree: Public (`/`, `/dashboard`, `/reports`, `/login`, `/signup`, `/admin/login`, `/unauthorized`, `*`) and Super Admin (`/admin`, `/admin/hostel-fees`, `/admin/mess`, `/admin/expenses`, `/admin/budgets`, `/admin/reports`, `/admin/users`, `/admin/audit-logs`, `/admin/settings`).
  - In-memory reactive state engine (`DemoDataContext`): Multi-month synthetic dataset (`2026-09`, `2026-10`, `2026-11`), baseline hostel fee snapshot (₹2,600), mess mode toggle (fixed vs per-meal with anti-duplication), outside expense CRUD, budget thresholds, publication gates, and client-side CSV/PDF exports.
  - Development mock authentication adapter (`AuthContext`) with quick persona switcher (Public Visitor, Registered Student, Super Admin).
  - Automated tests: 10/10 Vitest tests passing (`currency.test.ts`, `financialRules.test.ts`, `components.test.tsx`).
  - Production build: Zero warnings, code-split into `vendor`, `charts`, `icons`, and `index` chunks.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=client    # 10/10 tests passed
  npm run build --workspace=client   # Compiled in 6.93s
  ```

---

### Phase 2: Backend Foundation, Database Schemas & Health Probes
- **Status**: Completed & Verified (Commit `b7a1e05`)
- **Objective**: Establish the enterprise-grade Node.js/Express/TypeScript backend foundation with MongoDB Atlas Mongoose models, strict environment validation, integer paise currency precision, security middlewares, and automated health/readiness probes.
- **Deliverables**:
  - **Environment & Database Configuration**:
    - `server/src/config/env.ts`: Strict Zod schema validating `NODE_ENV`, `PORT`, `MONGODB_URI`, `CLIENT_ORIGIN`, `LOG_LEVEL`, `DEFAULT_HOSTEL_FEE_PAISE`.
    - `server/src/config/database.ts`: Connection manager handling initial connection failures, connection state observers, and graceful cleanup on `SIGINT`/`SIGTERM`.
    - `server/src/config/cors.ts` & `server/src/config/rateLimit.ts`: Whitelist-based CORS and IP rate limiting (300 req/15 min).
  - **Integer Paise Financial Foundation (`server/src/utils/money.ts`)**:
    - Centralized representation storing all currency amounts in integer paise (`1 INR = 100 Paise`), eliminating floating-point drift.
    - Zero double-counting rule: Fixed mess fee vs per-meal billing mutually exclusive charge rules; payments strictly settle charges without generating duplicate expenses.
    - Conversion and formatting helpers: `rupeesToPaise`, `paiseToRupees`, `paiseToRupeesString`, `formatPaiseToINR`.
  - **8 Production Mongoose Models (`server/src/models/`)**:
    - `User`: Unique email, Argon2id hash storage, role enum (`super_admin` vs `public_user`), safe projection `toSafeJSON()`.
    - `HostelFeeRecord`: Baseline ₹2,600 (`260000` paise) preservation, unique `billingPeriod`.
    - `MessBillingPeriod`: Mutually exclusive billing modes (`fixed` vs `per_meal`), positive fixed fee constraint.
    - `MealRecord`: Attendance and rate tracking in paise, compound unique index `{ billingPeriod: 1, date: 1, mealType: 1 }`.
    - `OutsideExpense`: 7 categorized spend types, positive paise validation, compound index `{ billingPeriod: 1, date: -1, category: 1 }`.
    - `MonthlyBudget`: Overall and category limits in paise with non-negative constraints.
    - `PublishedReport`: Controlled public snapshot in paise, compound index `{ isPublished: 1, billingPeriod: -1 }`.
    - `AuditLog`: Immutable change history without sensitive secrets, indexed by timestamp and entity type.
  - **Express Application & Middleware**:
    - Clean separation of Express app configuration (`server/src/app.ts`) from network listener (`server/src/server.ts`).
    - Middlewares: `requestId` (UUIDv4 header), `requestLogger` (structured timing), `validateRequest` (Zod), `notFound` (404), and `errorHandler` (safe production responses).
  - **Probes**:
    - `GET /api/health` (liveness) -> HTTP 200 with runtime statistics.
    - `GET /api/health/ready` (readiness) -> HTTP 200 when MongoDB is connected, HTTP 503 when disconnected, without leaking infrastructure secrets.
  - **Frontend Client Preparation**:
    - `client/src/services/apiClient.ts` configured with `VITE_API_BASE_URL` without displacing Phase 1 mock data.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=server    # 50/50 backend tests passed (4 test files)
  npm run build --workspace=server   # TypeScript compile cleanly passed
  npm run test --workspace=client    # 10/10 frontend tests passed
  npm run build --workspace=client   # Production bundle built in 5.11s
  ```

---

### Phase 3: Authentication & Super Admin Security
- **Status**: Completed & Verified
- **Objective**: Implement production-oriented authentication, session security, and role-based authorization using Argon2id, JWT with HttpOnly cookies, and Super Admin provisioning.
- **Deliverables**:
  - **Cryptographic & Session Services (`server/src/services/auth.service.ts`)**:
    - High-memory Argon2id password hashing (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`).
    - Cryptographically signed JWT tokens with 7-day expiration.
    - Secure `HttpOnly`, `SameSite: 'lax'`, `path: '/'` cookie issuance (`sst_auth_token`).
  - **Validation & Rate Limiting**:
    - Zod schemas (`server/src/validators/auth.validators.ts`) enforcing min 8-character password complexity and safe email normalization.
    - Dedicated authentication rate limiter (`authRateLimiter`) restricting brute-force attacks to 15 attempts / 15 minutes.
  - **API Endpoints (`server/src/routes/auth.routes.ts`)**:
    - `POST /api/auth/signup`: Registers students with server-enforced `public_user` role. Disregards any submitted privilege fields.
    - `POST /api/auth/login`: Standard user login verifying credentials against Argon2id hash.
    - `POST /api/auth/admin/login`: Super Admin gateway strictly verifying `role === 'super_admin'`. Rejects non-admin credentials with 403 Forbidden.
    - `POST /api/auth/logout`: Clears the HttpOnly session cookie.
    - `GET /api/auth/me`: Restores user session from cookie or Bearer token.
    - `GET /api/auth/admin/verify`: Server probe verifying Super Admin privileges.
  - **Middlewares (`server/src/middleware/auth.middleware.ts`)**:
    - `requireAuthenticatedUser`: Validates JWT token and checks active account status.
    - `requireSuperAdmin`: Enforces `user.role === 'super_admin'` independently of client visibility.
    - `csrfOriginProtection`: Verifies `Origin` headers on state-mutating requests.
  - **Super Admin Provisioning CLI (`server/src/scripts/seedSuperAdmin.ts`)**:
    - `npm run seed:admin --workspace=server` operational bootstrap command.
    - Reads credentials strictly from environment variables.
    - Fails closed if any Super Admin account already exists.
    - Writes immutable bootstrap `AuditLog` entry.
  - **Frontend Integration (`client/src/context/AuthContext.tsx`)**:
    - Connected `loginAsStudent`, `loginAsAdmin`, `signupStudent`, `logout`, and `restoreSession` to real backend endpoints.
    - Protected `AdminGuard` in router with session loading states to prevent premature redirect loops.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=server    # 75/75 backend tests passed (7 test files)
  npm run build --workspace=server   # TypeScript compile cleanly passed
  npm run test --workspace=client    # 10/10 frontend tests passed
  npm run build --workspace=client   # Production bundle built cleanly
  ```

---

### Phase 4: Implement Hostel Fees, Mess Management, and Outside Expenses
- **Status**: Completed & Verified
- **Objective**: Implement complete financial management modules with strict access control, integer paise precision, anti-duplication safeguards, and immutable audit logging using Node.js, Express.js, TypeScript, Mongoose, and React.
- **Deliverables**:
  - **Module A — Hostel Accommodation Fee (`server/src/services/hostelFee.service.ts`)**:
    - Default baseline accommodation fee of ₹2,600 (`260000` paise) enforced automatically on creation.
    - Historical charges preserved immutably across billing periods. Overriding a single month sets `isOverridden: true` without altering other periods.
    - Unique compound index on `billingPeriod` preventing duplicate records (HTTP 409 Conflict).
    - Payment details (`status = 'paid'`, `paidDate`, `receiptReference`) recorded without creating separate expenses or double-counting.
    - Endpoints: `GET /api/admin/hostel-fees`, `GET /api/admin/hostel-fees/:id`, `POST /api/admin/hostel-fees`, `PATCH /api/admin/hostel-fees/:id`, `DELETE /api/admin/hostel-fees/:id`.
  - **Module B — Hostel Mess Management (`server/src/services/mess.service.ts`)**:
    - **Mode A: Per-Meal Billing**: Configurable unit rates (`ratesPaise`), attended meals calculated dynamically (`costPaise = ratePaise`), skipped meals (`attended: false`) charge `0` paise.
    - **Mode B: Fixed Monthly Mess Fee**: Period configured with `billingMode: 'fixed'` and positive `fixedFeePaise`.
    - **Anti-Duplication Enforcement**: Individual meal records logged during a fixed billing period automatically receive `isChargeable = false` and `costPaise = 0`. Attendance is verified without creating double food charges.
    - **Mode Switching Synchronization**: Switching to `fixed` mode triggers bulk atomic updates setting all existing meals in the period to non-chargeable (`isChargeable: false, costPaise: 0`). Switching to `per_meal` restores chargeable status.
    - Compound uniqueness `{ billingPeriod: 1, date: 1, mealType: 1 }` prevents duplicate meal records (HTTP 409 Conflict).
    - Endpoints: `GET /api/admin/mess/periods`, `GET /api/admin/mess/periods/:period`, `POST /api/admin/mess/periods`, `PATCH /api/admin/mess/periods/:period`, `GET /api/admin/mess/meals`, `POST /api/admin/mess/meals`, `PATCH /api/admin/mess/meals/:id`, `DELETE /api/admin/mess/meals/:id`.
  - **Module C — Outside Hostel Spending (`server/src/services/outsideExpense.service.ts`)**:
    - Complete CRUD for 7 categorized spending areas (`restaurants`, `street_food`, `online_order`, `snacks`, `groceries`, `beverages`, `other`).
    - Positive amount in integer paise validation via Zod (`createOutsideExpenseSchema`).
    - Multi-criterion filtering: Title regex search, category, payment method, billing period, and date range.
    - Sorting by date or amount, server-side pagination with count and aggregated total amount in paise.
    - Endpoints: `GET /api/admin/outside-expenses`, `GET /api/admin/outside-expenses/:id`, `POST /api/admin/outside-expenses`, `PATCH /api/admin/outside-expenses/:id`, `DELETE /api/admin/outside-expenses/:id`.
  - **Mandatory RBAC & Security**:
    - All admin routes guarded by `requireAuthenticatedUser` and `requireSuperAdmin`.
    - Unauthenticated visitors blocked with HTTP 401 Unauthorized; registered students blocked with HTTP 403 Forbidden.
    - State-mutating routes protected by `csrfOriginProtection`.
  - **Immutable Audit Logging**:
    - Every successful administrative mutation records an `AuditLog` entry tracking `performedBy`, `performerEmail`, `action` (`CREATE`, `UPDATE`, `DELETE`), `entityType` (`hostel_fee`, `billing_period`, `mess_log`, `outside_expense`), `entityId`, and `changesSummary`.
    - Zero sensitive user data or authentication credentials logged.
  - **Frontend Integration**:
    - Connected `HostelFeeManagementPage.tsx`, `MessManagementPage.tsx`, and `OutsideSpendingPage.tsx` to real backend endpoints using `apiClient`.
    - Implemented optimistic/synchronized updates with `DemoDataContext` and graceful offline fallback for standalone preview.
    - Clear loading spinners, feedback alerts (success/error), and delete confirmations.
  - **Automated Verification**:
    - New backend test suites: `financial.hostelFee.test.ts` (7 tests), `financial.mess.test.ts` (10 tests), `financial.outsideExpense.test.ts` (8 tests).
    - Total server test suite: 100/100 tests passing across 10 test files.
    - Total client test suite: 10/10 tests passing across 3 test files.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=server    # 100/100 backend tests passed (10 test files)
  npm run build --workspace=server   # TypeScript strict compilation cleanly passed (0 errors)
  npm run test --workspace=client    # 10/10 frontend tests passed (3 test files)
  npm run build --workspace=client   # Production bundle built in 5.70s (0 errors)
  ```

---

### Phase 5: Dashboard, Analytics & Monthly Budget
- **Status**: Completed & Verified
- **Objective**: Implement the authoritative backend analytics engine and financial dashboard connected to MongoDB, full monthly budget management for the Super Admin, payment ledger separation, responsive Recharts visualizations, deterministic observations, and privacy-preserving public aggregate views.
- **Deliverables**:
  - **Authoritative Backend Analytics Engine (`server/src/services/analytics.service.ts`)**:
    - **9 Authoritative KPIs (calculated strictly in integer paise)**:
      1. *Hostel Accommodation Charges*: Period-specific accommodation fee record (`HostelFeeRecord.amountPaise`).
      2. *Mess Expenditure*: Respects mess mode anti-duplication; fixed fee counted once in fixed mode, meal records summed in per-meal mode.
      3. *Outside Spending*: Sum of all 7 outside expense categories without double-counting.
      4. *Total Recognized Expenditure*: Exact sum of accommodation + mess + outside expenses.
      5. *Monthly Budget*: Configured monthly budget target in paise.
      6. *Remaining Budget*: Budget minus total recognized expenditure (`null` if unconfigured).
      7. *Budget Utilization %*: `(expenditure / budget) * 100` with division-by-zero protection (safely `0%` when budget is 0 or unconfigured).
      8. *Average Daily Spending*: `expenditure / daysElapsed`, with dynamic explanatory text detailing elapsed days.
      9. *Highest Spending Day*: Date and peak expenditure amount across combined cost centers.
    - **Payment Ledger Separation**: Independently computes `amountChargedPaise`, `amountPaidPaise`, `outstandingAmountPaise`, and `recognizedExpenditurePaise`. Settling payments never increments recognized expenditure.
    - **Time-Series & Breakdown Aggregations**: Daily spending trend with accommodation/mess/outside stack, weekly summaries, cost center distribution, outside category breakdown.
    - **Month-over-Month (MoM) Comparison**: Current vs previous month absolute and percentage variance; handles missing previous-month data gracefully with honest `hasPreviousData: false`.
    - **Category Budget Variance**: Real-time spending tracked against optional category-level limits with over-budget alerts.
    - **Deterministic Observations**: Data-backed insights (budget status, MoM trend, peak category) generated purely from verified metrics.
    - **Publication Status Management**: Administrative publish/unpublish workflow toggling visibility in `PublishedReport`.
  - **Super Admin Monthly Budget Service (`server/src/services/budget.service.ts`)**:
    - Full CRUD for monthly budgets (`totalBudgetPaise`, `categoryBudgetsPaise`, `notes`).
    - Unique compound index on `billingPeriod` preventing duplicate records (HTTP 409 Conflict).
    - Immutable audit trail recording all budget creations, updates, and deletions.
  - **Public Aggregate Analytics & Draft Barrier (`server/src/controllers/public.controller.ts`)**:
    - Enforces publication gate on `GET /api/public/dashboard`.
    - Returns draft status barrier without leaking any private transactions, receipts, payment statuses, or intermediate numbers for unpublished months.
    - Returns high-level anonymized aggregates when published.
  - **Frontend Full-Stack Integration**:
    - `client/src/pages/admin/AdminDashboardPage.tsx`: Connected to `/api/admin/analytics/dashboard`; displays 9 KPI cards, payment status ledger, daily trend chart, cost center donut chart, category bar chart, MoM comparison card, deterministic observations, month/year selector, and publication toggle.
    - `client/src/pages/admin/BudgetManagementPage.tsx`: Connected to `/api/admin/budgets` and live analytics variance; allows setting total budget and category limits; displays progress gauges, over-budget warnings, and feedback banners.
    - `client/src/pages/PublicDashboardPage.tsx`: Connected to `/api/public/dashboard`; displays draft barrier when unpublished, and full 9 KPIs, charts, and observations when published.
  - **Automated Verification**:
    - 3 new backend test suites: `financial.budget.test.ts` (7 tests), `financial.analytics.test.ts` (6 tests), `public.dashboard.test.ts` (2 tests).
    - Total server test suite: 115/115 tests passing across 13 test files.
    - Total client test suite: 10/10 tests passing across 3 test files.
    - Production builds passing with 0 errors across client and server.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=server    # 115/115 backend tests passed (13 test files)
  npm run build --workspace=server   # TypeScript strict compilation cleanly passed (0 errors)
  npm run test --workspace=client    # 10/10 frontend tests passed (3 test files)
  npm run build --workspace=client   # Production bundle built in 4.51s (0 errors)
  ```

---

### Phase 6: Reports, Publishing & PDF/CSV Export
- **Status**: Completed & Verified
- **Objective**: Implement a complete reports interface with month/year cycle selection, Super Admin publication lifecycle (generate draft, preview, publish, unpublish, republish), historical snapshot immutability, stale-report detection when underlying data changes, authoritative server-side PDF export via `pdfkit`, formula-injection-safe CSV export (CWE-1236 mitigation), public reports portal with draft 404 barriers, and full `AuditLog` integration.
- **Deliverables**:
  - **Export Generation Engine**:
    - `server/src/utils/pdfGenerator.ts`: Generates professional, print-ready PDF using `pdfkit` entirely in-memory (no filesystem footprint). Contains executive summary cards, 3-cost-center ledger breakdown, budget variance, payment status table, outside spending category breakdown, deterministic observations, and institutional disclaimer.
    - `server/src/utils/csvGenerator.ts`: Generates structured CSV with RFC 4180 escaping, UTF-8 BOM (`\uFEFF`), and spreadsheet formula injection defense (`sanitizeCsvCell` neutralizes leading `=`, `+`, `-`, `@`, `\t`, `\r` with single-quote escaping).
  - **Database Schemas & Stale Detection (`server/src/models/PublishedReport.ts`)**:
    - Enriched `PublishedReport` schema with `summarySnapshot` (9 authoritative KPIs, payment ledger, daily peak, outside categories), `fullAnalyticsSnapshot`, `version`, `generatedAt`, `publishedAt`, and `publishedBy`.
    - Added `'published_report'` entity type to `AuditLog`.
    - Dynamic stale detection: Compares live total expenditure against snapshotted expenditure on admin inspection; flags `isStale: true` without silently altering historical snapshots.
  - **Super Admin Publishing & History Service (`server/src/services/report.service.ts`)**:
    - `listReports`: Lists all historical reporting cycles with publication and staleness status.
    - `getReportDetails`: Returns snapshot, live comparison, staleness indicator, and payment details.
    - `generateDraftReport`: Creates or refreshes a draft report snapshot from authoritative Phase 5 analytics.
    - `publishReport`: Sets `isPublished: true`, records publisher and timestamp, emits `PUBLISH` audit event.
    - `unpublishReport`: Sets `isPublished: false`, immediately revoking public access; emits `UNPUBLISH` audit event.
    - `republishReport`: Explicit admin action that re-evaluates authoritative analytics, updates snapshots, increments version, and emits `UPDATE` audit event.
    - `getReportAuditHistory`: Retrieves chronological audit events for the report cycle.
    - `exportReportToPdf` & `exportReportToCsv`: Produces streamable binary buffers with safe headers.
  - **API Controllers & Routing**:
    - Super Admin Endpoints: Mounted at `/api/admin/reports/*` protected by `requireAuthenticatedUser`, `requireSuperAdmin`, and `csrfOriginProtection`.
    - Public Endpoints: Mounted at `/api/public/reports/*` with `Cache-Control: no-cache, no-store, must-revalidate, private` headers. Unpublished or draft cycles return HTTP 404 with zero info leakage.
  - **Frontend Full-Stack Pages**:
    - `client/src/pages/admin/AdminReportsPage.tsx`: Connected to `/api/admin/reports/*`; month/year picker, draft/published/stale status badges, stale discrepancy banner with "Republish Updated Report" trigger, live preview modal, audit history modal, and PDF/CSV download triggers.
    - `client/src/pages/PublicReportsPage.tsx`: Connected to `/api/public/reports/*`; cycle selector showing published periods, 404 draft barrier for unpublished cycles, 9-card KPI grid, payment status table, and public PDF/CSV download triggers.
    - `client/src/services/apiClient.ts`: Added generic `download(endpoint, filename)` helper for handling binary file blobs.
  - **Automated Verification**:
    - New backend test suite: `server/src/tests/reports.test.ts` (14 comprehensive integration tests covering RBAC, draft generation, publication, unpublication, stale detection, PDF buffer generation, CSV formula injection defense, and 404 barriers).
    - Total server test suite: 129/129 tests passing across 14 test files.
    - Total client test suite: 10/10 tests passing across 3 test files.
    - Zero TypeScript compilation errors in server (`tsc`).
    - Zero build warnings or errors in client Vite production bundle.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=server    # 129/129 backend tests passed (14 test files)
  npm run build --workspace=server   # TypeScript strict compilation cleanly passed (0 errors)
  npm run test --workspace=client    # 10/10 frontend tests passed (3 test files)
  npm run build --workspace=client   # Production bundle built in 8.53s (0 errors)
  ```


---

### Phase 7: User Management, Admin Controls & Audit Logs
- **Status**: Completed & Verified
- **Objective**: Implement a complete user management section accessible only to the Super Admin, with server-side pagination, search, role and status filtering, safe account suspension/reactivation, immediate server-side session revocation (`tokenVersion` & `sessionsRevokedAt`), administrative self-suspension protection, last-admin lockout defense, and an immutable, filterable audit log explorer.
- **Deliverables**:
  - **Account Governance & Session Invalidation**:
    - `server/src/models/User.ts`: Added `tokenVersion` (default 0) and `sessionsRevokedAt` (Date) to `User` schema and `IUser` interface.
    - `server/src/middleware/auth.middleware.ts`: Enhanced `requireAuthenticatedUser` to verify JWT `tokenVersion` and issuance timestamp against database values on every request, rejecting revoked sessions with HTTP 401 (`SESSION_REVOKED`).
    - `server/src/services/auth.service.ts`: Signs `tokenVersion` into JWT payload.
  - **User Management Business Engine (`server/src/services/user.service.ts`)**:
    - `listUsers`: Server-side pagination, search by name or email with regex escaping, filtering by status (`active`, `suspended`) and role (`super_admin`, `public_user`), allowlisted sorting (`createdAt`, `displayName`, `email`, `lastLoginAt`, `status`, `role`).
    - `getUserById`: Retrieves full account metadata and recent audit trail.
    - `updateUserStatus`: Suspends or reactivates an account. Enforces self-suspension barrier (`actor._id !== target._id`) and protects the last active Super Admin. Invalidate active sessions immediately upon suspension.
    - `revokeUserSessions`: Atomically increments `tokenVersion` and updates `sessionsRevokedAt`, instantly terminating active sessions across all devices.
  - **Administrative Audit Log Engine (`server/src/services/auditLog.service.ts`)**:
    - `listAuditLogs`: Server-side pagination, search across changesSummary, performerEmail, entityId, and IP address; filtering by action type, entity type, and date range (`startDate <= endDate`).
    - `getAuditStats`: Aggregate counts grouped by action and entity type for admin metric cards.
    - `getAuditLogById`: Fetches individual audit entry payload.
    - Append-only immutability: zero mutation or deletion routes exposed.
  - **API Controllers & Routing**:
    - Mounted `/api/admin/users/*` and `/api/admin/audit-logs/*` under `/api/admin` with `requireAuthenticatedUser`, `requireSuperAdmin`, and `csrfOriginProtection`.
    - Handled `ZodError` in `errorHandler.ts` returning standardized HTTP 400 `VALIDATION_ERROR` responses.
  - **Frontend Integration**:
    - `client/src/pages/admin/UserManagementPage.tsx`: Connected to real backend API; search input, status/role dropdowns, sort controls, 4 summary metric cards, user table with "Protected" badge on current admin, account inspection modal, suspension confirmation modal, and session revocation modal.
    - `client/src/pages/admin/AuditLogsPage.tsx`: Connected to real backend API; search input, action/entity dropdowns, date range inputs, 4 summary metric cards, audit table with action badges, and full JSON payload inspection modal.
  - **Automated Verification**:
    - 2 new test suites: `server/src/tests/userManagement.test.ts` (11 tests) and `server/src/tests/auditLogs.test.ts` (9 tests).
    - Updated `server/src/tests/models.test.ts` with User schema tests.
    - Full server test suite: **150/150 tests passing across 16 test files**.
    - Full client test suite: **10/10 tests passing across 3 test files**.
    - Zero TypeScript compilation errors in server (`tsc`).
    - Clean client Vite production bundle built with 0 errors.
- **Verification Commands Executed**:
  ```bash
  npm run test --workspace=server    # 150/150 backend tests passed (16 test files)
  npm run build --workspace=server   # TypeScript strict compilation cleanly passed (0 errors)
  npm run test --workspace=client    # 10/10 frontend tests passed (3 test files)
  npm run build --workspace=client   # Production bundle built in 6.16s (0 errors)
  ```


---

### Phase 8: Deployment Preparation & Production Validation
- **Status**: Completed & Verified
- **Objective**: Configure and validate deployment pipelines for Vercel (Frontend), Render (Backend), and MongoDB Atlas, perform final security hardening, and enforce all quality gates.
- **Deliverables**:
  - `render.yaml`: Complete Render Blueprint specification with health check path (`/health`), environment variable mappings, and build/start commands.
  - `client/vercel.json`: Vercel SPA rewrite configuration routing `/(.*)` to `/index.html` with security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`).
  - `client/src/services/apiClient.ts`: Production API base URL fallback hardened with relative `/api` path.
  - `server/src/config/cors.ts`: Trailing-slash normalization for robust cross-origin verification.
  - `docs/SECURITY_AUDIT.md`: 10-point comprehensive security and financial data integrity audit report.
  - Monorepo quality gates: Configured workspace-level lint commands (`client`: `tsc -b`, `server`: `tsc --noEmit`).
  - Production release checklist and deployment guides in `README.md`.
- **Acceptance Criteria & Verification**:
  - Monorepo linting: `npm run lint` cleanly passes across client and server with 0 errors.
  - Monorepo testing: `npm run test` executes **160 passing tests** (150 backend + 10 frontend) with 0 failures.
  - Production builds: `npm run build` generates optimized client bundle (Rollup/Vite) and compiled server (`dist/`).
- **Verification Commands Executed**:
  ```bash
  npm run lint                       # 0 errors across both workspaces
  npm run test --workspaces          # 160/160 tests passed (19 test files)
  npm run build --workspaces         # Both workspaces built cleanly
  ```

---

## 3. Comprehensive Testing Strategy

```
+-------------------------------------------------------------------------------+
|                             TEST PYRAMID ARCHITECTURE                         |
+-------------------------------------------------------------------------------+
|                                                                               |
|                             [ E2E Smoke Tests ]                               |
|                     Full workflow: Login -> Add Expense                       |
|                         -> Publish -> Public PDF Download                     |
|                                                                               |
|                     [ API Integration Tests (Supertest) ]                     |
|               - Auth routes & RBAC enforcement                                |
|               - Hostel fee snapshot & ₹2,600 persistence                      |
|               - Mess mode exclusivity & anti-duplication                      |
|               - Outside expense mutations & audit trail                       |
|               - Published vs Unpublished gatekeeping                          |
|                                                                               |
|                 [ Unit Tests (Vitest & React Testing Library) ]               |
|               - Currency formatter (en-IN formatting)                         |
|               - Zod validation schemas (Client & Server)                      |
|               - Password hashing & token verification                         |
|               - UI components & calculation helpers                           |
|                                                                               |
+-------------------------------------------------------------------------------+
```

### Key Integration Test Scenarios
1. **Hostel Fee Immutability**:
   - Create period `2026-10` with default ₹2,600.
   - Update default setting to ₹3,000.
   - Assert period `2026-10` retains `hostelFeeSnapshot.rate === 2600`.
2. **Mess Mode Exclusivity**:
   - Set period to `fixed` mode with amount ₹3,200.
   - Post meal log with cost ₹80.
   - Assert total mess expense remains ₹3,200.
3. **Privilege Escalation Prevention**:
   - Attempt to call `POST /api/v1/auth/signup` with `{ "role": "super_admin" }`.
   - Assert created user has `role === 'public_user'`.
   - Attempt admin mutation using `public_user` token; assert HTTP 403 Forbidden.
4. **Publication Gate**:
   - Create draft period `2026-10` with expenses.
   - Request `GET /api/v1/public/reports/pdf?period=2026-10` without auth; assert HTTP 403.
   - Admin publishes period; re-request public endpoint; assert HTTP 200 and valid PDF stream.

---

## 4. Dependencies, Risks & Mitigation Matrix

| Identified Risk | Severity | Mitigation Strategy |
|---|:---:|---|
| **Floating point inaccuracies in financial calculations** | Medium | All currency values are rounded using explicit integer math or `Math.round((x + Number.EPSILON) * 100) / 100`. Stored with 2 decimal precision. |
| **Accidental retroactive rate changes** | High | Rates are snapshotted directly into the monthly period record. Historical months do not query current settings for historical totals. |
| **Double billing in mess management** | High | Backend rejects per-meal calculations when fixed mode is active; compound unique index on `{ billingPeriod, date, mealType }` prevents duplicate daily meal entries. |
| **Public exposure of private student data** | Critical | Public endpoints invoke dedicated projection services that omit emails, user IDs, private notes, and unverified receipts. |
| **Brute-force attacks on Super Admin login** | High | Dedicated rate limiter enforces maximum 5 attempts per 15 minutes per IP address; all login attempts recorded in audit log. |
| **Monorepo script mismatch** | Low | Root `package.json` coordinates scripts across standard npm workspaces with `--workspaces` flag. |
