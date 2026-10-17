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

### Phase 3: Financial Engine & Backend API Implementation
- **Objective**: Implement all business logic services and controllers for hostel fees, mess billing, outside expenses, and budgets.
- **Deliverables**:
  - **Hostel Fee Engine**: Handles monthly period creation, snapshotting the active default fee (₹2,600), and payment status tracking.
  - **Mess Deduplication Engine**: Enforces mutually exclusive modes (`fixed` vs `per_meal`). Validates against double-billing and calculates daily meal totals.
  - **Outside Spending Module**: CRUD operations with categories (`restaurants`, `street_food`, `online_order`, `snacks`, `groceries`, `beverages`, `other`).
  - **Budget Variance Engine**: Computes actual vs budgeted spend and percentage utilization.
  - **Audit Logging Interceptor**: Automatically records before-and-after snapshots on every mutation.
- **Acceptance Criteria**:
  - Updating default hostel fee does not mutate existing monthly periods.
  - In `fixed` mess mode, per-meal costs contribute ₹0 to billing totals.
  - Duplicate meal log on identical date and mealType returns HTTP 409.
  - Every mutation generates a corresponding `AuditLog` document.

---

### Phase 4: Reporting & Export Engine
- **Objective**: Implement server-side generation of high-fidelity PDF and CSV reports, along with public aggregate data projections.
- **Deliverables**:
  - `services/export.service.ts`:
    - PDF rendering engine (PDFKit) generating a structured document with distinct sections: Institution header, Section A (Hostel Accommodation ₹2,600), Section B (Hostel Mess), Section C (Outside Spending), and Section D (Summary & Budget Variance).
    - CSV streaming engine generating clean tabular financial data.
  - Public API controllers: `getPublicDashboard`, `getPublicMonthlyReport`, `downloadPublicPDF`, `downloadPublicCSV`.
  - Publication workflow: Super Admin publish/unpublish toggle endpoint.
- **Acceptance Criteria**:
  - Unauthenticated requests to unpublished periods return HTTP 403 Forbidden.
  - Generated PDF and CSV outputs clearly distinguish accommodation charges from food expenses.
  - Zero sensitive user data (emails, hashes, private notes) exposed in public exports.

---

### Phase 5: Frontend Design System & Public Experience
- **Objective**: Build the public-facing UI using React, Tailwind CSS, Lucide React, and Recharts with modern design aesthetics.
- **Deliverables**:
  - Theme & Typography: Inter/Outfit typography, tailored slate/indigo palette, clean card layouts, glassmorphic accents.
  - Currency Formatter: Standardized `@/utils/currency.ts` rendering INR (`₹2,600`).
  - Components: Navbar, Footer, MetricCard, ExpenseDonutChart, DailyTrendLineChart, CategoryBarChart.
  - Pages:
    - Landing Page (`/`): Product showcase and summary.
    - Public Dashboard (`/dashboard`): Visualized analytics for published periods.
    - Report Portal (`/reports`): Published period browser with PDF/CSV download triggers.
    - Student Login (`/login`) & Registration (`/signup`).
- **Acceptance Criteria**:
  - Fully responsive across mobile, tablet, and desktop viewports.
  - Data fetching managed cleanly via TanStack Query with loading skeletons and error states.
  - Public pages load smoothly without requiring authentication.

---

### Phase 6: Super Admin Management Portal
- **Objective**: Build the comprehensive, secure Super Admin portal under `/admin/*`.
- **Deliverables**:
  - Admin Login Page (`/admin/login`) with distinct styling and rate-limit error feedback.
  - Admin Protected Layout with persistent sidebar, breadcrumbs, and role guard.
  - Management Modules:
    - **Hostel Fee Manager**: Rate adjustment interface, monthly payment status toggles.
    - **Mess Billing Console**: Toggle between Fixed and Per-Meal modes, daily meal logger with quick-select buttons.
    - **Outside Expense Tracker**: Interactive table with modal forms for quick expense logging, filtering, and receipt attachments.
    - **Budget Planner**: Monthly budget allocations and visual threshold gauges.
    - **Publication Manager**: Publish/unpublish toggles for monthly reports.
    - **Audit Log Explorer**: Searchable, filterable timeline of all admin operations.
- **Acceptance Criteria**:
  - Unauthenticated or non-admin users redirected to `/admin/login`.
  - Form validations powered by React Hook Form + Zod matching backend schemas.
  - Optimistic UI updates with instant feedback and toast notifications.

---

### Phase 7: Automated Testing & Security Hardening
- **Objective**: Comprehensive test coverage across backend and frontend, accompanied by an OWASP security audit.
- **Deliverables**:
  - **Backend API Integration Tests**: Vitest + Supertest testing auth flows, RBAC enforcement, financial calculations, deduplication, and export generation.
  - **Frontend Unit & Component Tests**: Vitest + React Testing Library testing currency formatting, form validation, and role guards.
  - Security hardening: HTTP security headers, CORS origin verification, input sanitization, rate-limiting verification.
- **Acceptance Criteria**:
  - Test suites execute and pass with zero failures.
  - Verified protection against unauthorized privilege escalation.

---

### Phase 8: Deployment Preparation & Production Validation
- **Objective**: Configure and validate deployment pipelines for Vercel (Frontend), Render (Backend), and MongoDB Atlas.
- **Deliverables**:
  - `render.yaml` or Render web service configuration with health check endpoint (`/health`).
  - `vercel.json` with SPA routing rewrite rules.
  - Production environment checklist and documentation.
- **Acceptance Criteria**:
  - Successful production builds in both client and server.
  - End-to-end smoke test verifying login, financial logging, report publication, and PDF export.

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
