# Edu Ledger

A production-grade, secure, full-stack MERN application built for personal and hostel living expense management, featuring monthly hostel accommodation fee tracking, mess dining plates & sharing, outside food & grocery spending, open read-only User View overview + direct CSV/PDF exports, and Admin-only management controls.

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
# Run all tests across frontend and backend workspaces (160 tests passing)
npm run test --workspace=client    # 10/10 frontend tests passing (3 test files)
npm run test --workspace=server    # 150/150 backend tests passing (16 test files)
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

## 🛡️ Authentication Endpoints (Phase 3)

- `POST /api/auth/signup`: Registers students with server-enforced `public_user` role.
- `POST /api/auth/login`: Standard user login with Argon2id password verification.
- `POST /api/auth/admin/login`: Super Admin gateway strictly verifying `role === 'super_admin'`.
- `POST /api/auth/logout`: Clears HttpOnly session cookie.
- `GET /api/auth/me`: Restores session from cookie or Bearer token.
- `GET /api/auth/admin/verify`: Server probe verifying Super Admin privileges.

---

## 📊 Reports, Publishing & PDF/CSV Export Engine (Phase 6)

### Public Report Endpoints
- `GET /api/public/reports`: Lists all verified, published monthly statements.
- `GET /api/public/reports/:billingPeriod`: Fetches published statement details (returns `404 Not Found` for drafts).
- `GET /api/public/reports/:billingPeriod/pdf`: Downloads authorized, print-ready PDF statement.
- `GET /api/public/reports/:billingPeriod/csv`: Downloads authorized CSV data with formula-injection defenses.

### Super Admin Report Operations (`/api/admin/reports`)
- `GET /api/admin/reports`: Lists all reports with publication status and stale detection flags.
- `POST /api/admin/reports/generate`: Generates an authoritative draft report snapshot from current records.
- `GET /api/admin/reports/:billingPeriod`: Retrieves report details and live record comparisons.
- `POST /api/admin/reports/:billingPeriod/publish`: Publishes report, increments version, and updates public portal.
- `POST /api/admin/reports/:billingPeriod/unpublish`: Revokes publication and immediately denies public access.
- `POST /api/admin/reports/:billingPeriod/republish`: Refreshes snapshot with modified underlying records.
- `GET /api/admin/reports/:billingPeriod/pdf`: Administrative preview of PDF statement (includes DRAFT watermark if unpublished).
- `GET /api/admin/reports/:billingPeriod/csv`: Administrative CSV download.
- `GET /api/admin/reports/:billingPeriod/history`: Immutable audit trail of report actions from `AuditLog`.

---

## 👥 User Management, Admin Controls & Audit Logs (Phase 7)

### Super Admin User Operations (`/api/admin/users`)
- `GET /api/admin/users`: Paginated list of registered accounts with server-side search, status/role filtering, and allowlisted sorting.
- `GET /api/admin/users/:userId`: Retrieves complete account metadata and recent audit history.
- `PATCH /api/admin/users/:userId/status`: Suspends or reactivates an account. Features self-suspension protection and prevents suspending the last active Super Admin.
- `POST /api/admin/users/:userId/revoke-sessions`: Terminates all active sessions for a user by incrementing `tokenVersion` and setting `sessionsRevokedAt`.

### Super Admin Audit Trail (`/api/admin/audit-logs`)
- `GET /api/admin/audit-logs`: Paginated, filterable audit log viewer supporting search, action filters, entity type filters, and date range verification (`startDate <= endDate`).
- `GET /api/admin/audit-logs/stats`: Aggregate event distribution metrics by action and entity type.
- `GET /api/admin/audit-logs/:logId`: Inspects full audit event metadata including actor, changes summary, client IP, and user-agent.
- **Append-Only Immutability**: No mutation or deletion routes exist for audit logs. Historical audit records cannot be rewritten.

---

## 🔒 Security & Data Integrity Guarantees

- **Integer Paise Standard**: Stored and calculated strictly as non-negative integer paise (`1 INR = 100 paise`), preventing IEEE 754 precision artifacts.
- **Draft Status Barrier**: Unpublished reports, private student notes, individual transactions, and payment methods are never exposed on public endpoints.
- **Zero Double-Counting**: Fixed monthly mess fees render meal logs non-chargeable; payment settlements clear assessed charges without being added as secondary expenditures.
- **CSV Injection Defenses**: All exported CSV text cells starting with `=`, `+`, `-`, `@`, `\t`, or `\r` are sanitized.
- **Stale Report Detection**: Reports are flagged as stale when underlying financial records are altered after publication, prompting explicit review and republication.

---

## 🌐 Production Deployment Guide

### Architecture Topology
- **Frontend**: [Vercel](https://vercel.com) (Edge CDN, Single-Page Application routing).
- **Backend**: [Render](https://render.com) (Node.js Web Service, process management, `/health` probe).
- **Database**: [MongoDB Atlas](https://www.mongodb.com/atlas) (Managed Replica Set with TLS and automated compound indexes).

---

### 1. MongoDB Atlas Setup
1. **Cluster Creation**: Provision an M0 (Free Tier) or dedicated M10+ cluster on MongoDB Atlas in your preferred region.
2. **Database User**: Create a dedicated database user with least privilege:
   - Built-in Role: `readWrite` on database `student_spend_tracker`.
   - Never use the `atlasAdmin` account for application runtime.
3. **Network Access**: Add the outbound IP addresses of your Render backend instance (or `0.0.0.0/0` with strong password authentication).
4. **Connection String**: Retrieve the connection URI:
   ```
   mongodb+srv://<username>:<password>@<cluster-url>/student_spend_tracker?retryWrites=true&w=majority&appName=StudentSpendTracker
   ```
5. **Indexes**: The Mongoose models automatically create all necessary compound indexes upon initial startup:
   - `MealRecord`: `{ billingPeriod: 1, date: 1, mealType: 1 }` (unique)
   - `HostelFeeRecord`: `{ billingPeriod: 1 }` (unique)
   - `OutsideExpense`: `{ billingPeriod: 1, date: -1, category: 1 }`
   - `PublishedReport`: `{ isPublished: 1, billingPeriod: -1 }`
   - `AuditLog`: `{ createdAt: -1 }`, `{ entityType: 1, entityId: 1 }`

---

### 2. Backend Deployment on Render
The repository includes a ready-to-use Render Blueprint configuration (`render.yaml`).

#### Option A: Deploy via Render Blueprint (`render.yaml`)
1. In the Render Dashboard, select **New > Blueprint**.
2. Connect your GitHub repository.
3. Render automatically detects `render.yaml` and sets up the `student-spend-tracker-backend` web service.
4. Fill in the required secret environment variables (`MONGODB_URI` and `CLIENT_ORIGIN`).

#### Option B: Manual Web Service Setup
1. Create a **New Web Service** pointing to the repository.
2. Configure settings:
   - **Root Directory**: `server`
   - **Environment**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
   - **Health Check Path**: `/health` (or `/api/health`)
3. Configure Environment Variables in Render:
   | Variable | Value / Description |
   |---|---|
   | `NODE_ENV` | `production` |
   | `PORT` | `10000` (or leave default assigned by Render) |
   | `MONGODB_URI` | `mongodb+srv://<user>:<pass>@<cluster>/student_spend_tracker` |
   | `CLIENT_ORIGIN` | `https://<your-vercel-app>.vercel.app` |
   | `JWT_SECRET` | Generate high-entropy 64-character random string |
   | `COOKIE_SECRET` | Generate high-entropy 32-character random string |
   | `COOKIE_NAME` | `sst_auth_token` |
   | `DEFAULT_HOSTEL_FEE_PAISE` | `260000` |
   | `LOG_LEVEL` | `info` |

---

### 3. Frontend Deployment on Vercel
1. In the Vercel Dashboard, select **Add New Project** and import the repository.
2. Configure Project Settings:
   - **Root Directory**: Select `client`
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build` (or `tsc -b && vite build`)
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`
3. Configure Environment Variable:
   - `VITE_API_BASE_URL`: `https://student-spend-tracker-backend.onrender.com/api`
4. Deploy. Vercel automatically applies `client/vercel.json` for SPA route rewrites and security response headers.

---

### 4. Operational Super Admin Provisioning
Once the backend and MongoDB Atlas are operational, provision the primary administrator using the secure CLI script:

```bash
# Locally or via Render Shell with production environment configured:
npm run seed:admin --workspace=server
```
- **Idempotency Guarantee**: The script checks if an active `super_admin` exists. If one exists, the script **fails closed** and aborts without overwriting existing credentials.
- **Argon2id Hashing**: Password is cryptographically hashed with memory-hard parameters before persisting.
- Passwords and secrets are never committed to version control.

---

## 📋 Production Release Checklist

### Automated Checks (Must Pass Before Deploy)
- [x] **Linting**: `npm run lint` passes across all workspaces with 0 errors.
- [x] **Client Test Suite**: `npm run test --workspace=client` (10/10 passed).
- [x] **Server Test Suite**: `npm run test --workspace=server` (150/150 passed).
- [x] **Client Build**: `npm run build --workspace=client` outputs optimized assets with code-splitting.
- [x] **Server Build**: `npm run build --workspace=server` compiles TypeScript cleanly into `dist/`.
- [x] **Secrets Hygiene**: Git history and working tree verified clean; no `.env` or secret keys committed.
- [x] **Production Runtime Vulnerabilities**: `npm audit --omit=dev` verifies 0 production vulnerabilities.

### Manual Operator Actions (Pre-Launch & Post-Launch)
- [ ] **Atlas IP Whitelist**: Ensure Render egress IPs or `0.0.0.0/0` are permitted in MongoDB Atlas.
- [ ] **Atlas Database User**: Verify `readWrite` permission on `student_spend_tracker`.
- [ ] **Render Environment**: Verify all production environment variables are configured.
- [ ] **Vercel Environment**: Verify `VITE_API_BASE_URL` points to the live Render backend.
- [ ] **Health Probe Check**: Verify `https://<render-backend>/health` returns `{"data":{"status":"pass"}}`.
- [ ] **Readiness Probe Check**: Verify `https://<render-backend>/api/health/ready` returns `{"data":{"database":{"status":"connected"}}}`.
- [ ] **Super Admin Provisioning**: Run `npm run seed:admin --workspace=server` to create the initial admin account.
- [ ] **Smoke Test Admin Login**: Sign in at `/admin/login` using provisioned Super Admin credentials.
- [ ] **Smoke Test Public Flow**: Verify `/` and `/reports` load public statements without prompting for login.
- [ ] **PDF/CSV Export Verification**: Download a published report and confirm formatting and formula escaping.

---

## 🔧 Troubleshooting & FAQ

### 1. `CORS request rejected from unauthorized origin`
- **Cause**: The `CLIENT_ORIGIN` environment variable on the backend does not match the frontend origin sending the request.
- **Resolution**: Set `CLIENT_ORIGIN` in Render to match the exact Vercel URL (e.g., `https://student-spend-tracker.vercel.app`). Note that trailing slashes are automatically handled by the server.

### 2. Readiness Probe returns 503 (`SERVICE_UNAVAILABLE`)
- **Cause**: The backend cannot connect to MongoDB Atlas.
- **Resolution**:
  - Verify the `MONGODB_URI` environment variable is set and contains the correct username, password, and database name.
  - In MongoDB Atlas, verify that Network Access permits access from Render.
  - Check the backend deployment logs for detailed Mongoose connection errors.

### 3. Vercel Direct Navigation Returns 404
- **Cause**: Missing single-page application URL rewrites.
- **Resolution**: Ensure `client/vercel.json` is deployed. It instructs Vercel to route all deep links to `/index.html`.

### 4. Session Cookie Not Saved in Production Browser
- **Cause**: Cross-origin cookie policies requiring HTTPS.
- **Resolution**: Ensure both frontend and backend are served over HTTPS. The session cookie is configured with `SameSite: 'lax'` (or `'none'` for cross-domain) and `secure: true` in production mode.

---

## 📌 Known Limitations & Operational Considerations

- **Single Active Super Admin Lockout**: The platform strictly prevents the final active Super Admin from suspending their account or revoking their admin privileges. To rotate administrators, provision a second Super Admin before deactivating the former.
- **Stateless PDF Generation**: PDF statements are rendered dynamically on demand using `pdfkit`. For high-traffic public downloads, consider caching generated PDF buffers via an edge CDN or cloud object store (e.g., AWS S3 / Cloudflare R2).
- **Timezone Standardization**: All billing periods and audit timestamps are standardized to UTC ISO-8601 strings. Indian Standard Time (IST, UTC+5:30) conversions are applied at the presentation layer for user-friendly display.

