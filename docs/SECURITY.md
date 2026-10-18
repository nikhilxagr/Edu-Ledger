# Security Architecture & Safeguards: Student Spend Tracker

This document outlines the security policies, cryptographic standards, defenses, and architectural safeguards implemented in the **Student Spend Tracker** application.

---

## 1. Threat Model & Three-Tier Role-Based Access Control (RBAC)

The system enforces strict permission isolation across three user personas:

| Role | Permissions & Scope | Attack Surface Mitigations |
| :--- | :--- | :--- |
| **Public Visitor** | No account required. Read-only access to published public dashboards, aggregated metrics, and authorized PDF/CSV reports. Cannot access administrative endpoints or mutate financial records. | Strict query projection filters (`isPublished: true`), zero access to private draft records, zero access to administrative mutation endpoints. |
| **Registered User** (`public_user`) | Authenticated student account. Can sign up, log in, log out, and inspect their own authenticated profile (`/api/auth/me`). Can view published monthly reports. Cannot create, edit, delete, or publish financial records. | Immutably assigned `public_user` on server. Client-submitted role parameters are strictly disregarded. Account suspension check on every request. |
| **Super Admin** (`super_admin`) | Authorized administrative staff. Dedicated login portal (`/admin/login`). Authorized to manage hostel fees, mess billing, outside spending, monthly budgets, and report publication. | Separate administrative gateway (`POST /api/auth/admin/login`), Argon2id password hashing, HTTP-only JWT cookies, independent server-side middleware verification (`requireSuperAdmin`), rate limiting, and immutable audit logging. |

### Role Privilege Safeguard
- Public user registration (`POST /api/auth/signup`) is fundamentally prohibited from setting or elevating the `role` field.
- The server hardcodes `role: 'public_user'` on every newly created user record, completely neutralizing mass-assignment privilege escalation attacks.
- Frontend visibility checks (such as hiding admin buttons) are treated strictly as UX conveniences. Every single protected backend endpoint independently verifies authorization via `requireSuperAdmin` middleware.

---

## 2. Authentication Architecture & Session Security

### 2.1 Cryptographic Standards
- **Password Hashing**: Passwords are hashed using **Argon2id** (the winner of the Password Hashing Competition) with recommended high-memory parameters:
  - Algorithm: `argon2id`
  - Memory cost: 65,536 KB (64 MB)
  - Time cost (iterations): 3
  - Parallelism: 4
  - Plaintext passwords are never stored, logged, or retained in memory longer than necessary for verification.
- **JWT Session Tokens**:
  - Signed using HMAC SHA-256 with a minimum 32-character high-entropy secret (`JWT_SECRET`).
  - Contains strictly non-sensitive identity metadata: `userId`, `email`, `role`, `iat`, `exp`.
  - Expiration: Configurable (default `7d`).

### 2.2 Cookie Configuration
Authentication tokens are transported exclusively via secure cookies:
- **`HttpOnly`**: Set to `true` on all auth cookies (`sst_auth_token`), preventing JavaScript execution (XSS) from reading or extracting the session token.
- **`Secure`**: Enforced in production (`NODE_ENV === 'production'`), ensuring cookies are transmitted strictly over HTTPS.
- **`SameSite`**: Set to `'lax'` (or `'none'` with `Secure` for verified cross-site deployment), mitigating Cross-Site Request Forgery (CSRF).
- **`Path`**: Scoped to `/`.
- **`MaxAge`**: 7 days (matching JWT expiration).
- **Session Termination**: Logging out (`POST /api/auth/logout`) explicitly clears the cookie with identical path and security parameters.

---

## 3. Super Admin Provisioning & Recovery Process

To maintain strict operational security, **no public Super Admin registration interface exists**.

### 3.1 Bootstrap CLI Command
Initial administrator provisioning is performed via a dedicated server script:
```bash
npm run seed:admin --workspace=server
```

### 3.2 Security Safeguards During Provisioning
1. **Protected Environment Inputs**: Credentials must be supplied via server environment variables (`SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, `SUPER_ADMIN_NAME`). They are never hardcoded or committed to git.
2. **Fail-Closed Duplicate Prevention**: The script explicitly checks if an active `super_admin` account already exists in the database. If any administrator exists, the script **immediately halts and aborts** without modifying or overwriting the existing account. This prevents credential hijacking via re-seeding.
3. **No Automatic Creation on Startup**: The server never creates an admin user automatically on boot, even if the database is empty.
4. **Audit Logging**: Successful administrator provisioning creates an immutable entry in `AuditLog` (`performedBy: 'bootstrap_cli_script'`).
5. **Administrator Password Recovery**: Account recovery requires authorized database administrator intervention to rotate the password hash directly, accompanied by an explicit audit log entry.

---

## 4. Network & Application Defenses

### 4.1 Security Headers via Helmet
Standard defensive HTTP headers are applied globally:
- `X-Content-Type-Options: nosniff` (prevents MIME type sniffing)
- `X-Frame-Options: SAMEORIGIN` (mitigates clickjacking)
- `Strict-Transport-Security` (HSTS enforcement)

### 4.2 Explicit CORS Policy (`server/src/config/cors.ts`)
- Configured with an explicit whitelist matching `CLIENT_ORIGIN`.
- Wildcard `*` origins are rejected when credentials (`credentials: true`) are enabled.
- Pre-flight OPTIONS requests are cached for 24 hours (`maxAge: 86400`).

### 4.3 CSRF & Origin Verification (`csrfOriginProtection`)
- For all state-mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`), the backend verifies the incoming `Origin` header against `CLIENT_ORIGIN`.
- Requests originating from unauthorized external domains are blocked with HTTP 403 Forbidden.

### 4.4 Rate Limiting & Denial of Service (DoS) Defense (`server/src/config/rateLimit.ts`)
- **Global Rate Limiter**: 300 requests per 15-minute sliding window per IP.
- **Auth Rate Limiter**: 15 authentication attempts per 15-minute window for `/api/auth/login`, `/api/auth/admin/login`, and `/api/auth/signup` to prevent brute-force attacks and credential stuffing.
- **Payload Size Limits**: JSON and URL-encoded bodies are capped at `100kb` (`express.json({ limit: '100kb' })`) to prevent heap exhaustion.

### 4.5 Request Tracing
- Every request is tagged with a unique UUIDv4 `X-Request-Id` for correlation across access logs and audit trails.

---

## 5. Sensitive Data Redaction & Safe Error Handling

### 5.1 Sensitive Field Redaction (`server/src/utils/logger.ts`)
The structured JSON logger automatically sanitizes objects before outputting:
- Keys redacted: `password`, `passwordHash`, `token`, `secret`, `authorization`, `cookie`, `jwt`, `creditCard`, `cvv`.
- Replaced with: `[REDACTED]`.

### 5.2 Safe Error Handling (`server/src/middleware/errorHandler.ts`)
- Operational exceptions (`AppError`) return descriptive status codes and user-safe messages.
- Unexpected server errors return a standardized generic message: `"An unexpected error occurred. Please try again later."`
- Stack traces, database URIs, connection strings, and collection internals are strictly hidden in production.

---

## 6. Permissions & Access Control Matrix

| Operation | Public Visitor | Registered User (`public_user`) | Super Admin (`super_admin`) |
| :--- | :---: | :---: | :---: |
| View published reports | Allowed | Allowed | Allowed |
| User Signup (`/api/auth/signup`) | Allowed | Disallowed | Disallowed |
| User Login (`/api/auth/login`) | Allowed | Allowed | Allowed |
| Admin Login (`/api/auth/admin/login`) | Disallowed | Disallowed (403) | Allowed (200) |
| View own profile (`/api/auth/me`) | Disallowed (401) | Allowed (200) | Allowed (200) |
| Log out (`/api/auth/logout`) | Allowed | Allowed | Allowed |
| Verify admin status (`/api/auth/admin/verify`) | Disallowed (401) | Disallowed (403) | Allowed (200) |
| Mutate financial records | Disallowed (401) | Disallowed (403) | Allowed (200) |
| Publish/unpublish reports | Disallowed (401) | Disallowed (403) | Allowed (Phase 6) |
| Inspect audit logs | Disallowed (401) | Disallowed (403) | Allowed (Phase 7) |
| Download public PDF/CSV reports | Allowed (Published) | Allowed (Published) | Allowed |
| Download draft PDF/CSV reports | Disallowed (404) | Disallowed (404) | Allowed (Preview) |
| List & search registered users | Disallowed (401) | Disallowed (403) | Allowed (Phase 7) |
| Suspend or reactivate user | Disallowed (401) | Disallowed (403) | Allowed (Phase 7) |
| Revoke user sessions | Disallowed (401) | Disallowed (403) | Allowed (Phase 7) |

---

## 7. Financial Data Integrity & Anti-Duplication Safeguards (Phase 4)

### 7.1 Mandatory Backend RBAC for Financial Mutations
- All endpoints under `/api/admin/*` are strictly guarded by `requireAuthenticatedUser` and `requireSuperAdmin`.
- Mutations (`POST`, `PATCH`, `DELETE`) are additionally protected by `csrfOriginProtection`.
- Client role spoofing is impossible: the authenticated user's role is extracted from verified JWT HttpOnly cookies and re-verified against active MongoDB user status on every request.

### 7.2 Integer Paise Precision Standard (`server/src/utils/money.ts`)
- All monetary amounts across the database schemas (`HostelFeeRecord`, `MessBillingPeriod`, `MealRecord`, `OutsideExpense`) are stored in integer paise (`1 INR = 100 Paise`).
- Eliminates floating-point rounding errors and precision loss.
- Conversions to Rupees occur strictly at the presentation boundary.

### 7.3 Domain Boundary & Anti-Duplication Controls
- **Hostel Accommodation Fee**:
  - Maintained in an isolated ledger (`HostelFeeRecord`) distinct from mess and outside expenses.
  - Baseline ₹2,600 (`260000` paise) is enforced by default.
  - Historical snapshots are immutable across billing periods; editing or overriding a period does not alter other past records.
  - Payment settlement updates status (`status = 'paid'`, `paidDate`, `receiptReference`) without creating duplicate expenditure lines.
- **Hostel Mess Anti-Duplication**:
  - Two mutually exclusive modes (`fixed` vs `per_meal`).
  - In Fixed Mode: All meal attendance records in that period have `isChargeable = false` and `costPaise = 0`. The fixed monthly fee is the sole recognized expense. Meals recorded are pure attendance checks and do not double-bill.
  - In Per-Meal Mode: Meals are dynamically charged based on verified attendance (`attended: true`). Skipped meals (`attended: false`) charge 0 paise.
  - Mode Switching Synchronization: Switching to `fixed` mode triggers bulk atomic updates setting all meals in the period to non-chargeable with 0 paise cost.
  - Unique Constraint: Compound unique index on `{ billingPeriod, date, mealType }` prevents duplicate meal logging.
- **Outside Spending Controls**:
  - Title and category sanitization with positive paise amounts enforced via Zod (`createOutsideExpenseSchema`).
  - Pagination, sorting, and regex searches are strictly isolated to prevent Denial-of-Service via unbounded collection scans.

### 7.4 Comprehensive Audit Trail
- Every administrative mutation (`CREATE`, `UPDATE`, `DELETE`) across hostel fees, mess periods, meal records, and outside expenses logs an immutable entry to `AuditLog`.
- Logs record: `performedBy` (Admin ObjectId), `performerEmail`, `action`, `entityType`, `entityId`, `changesSummary`, and timestamp.
- Passwords, cookies, tokens, and database credentials are strictly omitted from audit records.

---

## 8. Analytics Privacy Barrier & Monthly Budget RBAC (Phase 5)

### 8.1 Public Dashboard Privacy Barrier & Publication Gate
- **Draft Status Gatekeeping**: Public visitors and registered users calling `GET /api/public/dashboard` are checked against `PublishedReport.findOne({ billingPeriod, isPublished: true })`.
- **Zero Information Leakage in Draft Mode**: If a billing period has not been explicitly published by the Super Admin, the public endpoint returns a sanitized `{ isPublished: false, message: "Financial data for YYYY-MM is currently in draft status..." }` payload. No intermediate KPI numbers, payment statuses, daily runs, or outside expense categories are exposed.
- **Privacy Projection on Published Data**: When published, data returned consists purely of high-level aggregated totals (sum of cost centers, weekly summaries, category percentages). Individual transactional rows, merchant notes, payment methods, receipt links, student emails, and user identifiers are strictly scrubbed from the response.

### 8.2 Monthly Budget RBAC & Financial Integrity
- **Super Admin Exclusive**: Only authenticated users with the `super_admin` role (`requireSuperAdmin`) can create, update, or delete monthly budgets (`/api/admin/budgets/*`).
- **CSRF Defense**: All state-mutating budget operations (`POST`, `PATCH`, `DELETE`) enforce origin verification (`csrfOriginProtection`).
- **Duplicate Prevention**: A unique compound index on `{ billingPeriod: 1 }` prevents concurrent or duplicate budget allocations for the same calendar month (returns HTTP 409 Conflict).
- **Division-by-Zero Defense**: Missing or zero budgets are handled deterministically without throwing exceptions or returning `Infinity` / `NaN`.

### 8.3 Authoritative Server-Side Calculation
- All KPI numbers, budget remaining amounts, utilization percentages, average daily run rates, and month-over-month variances are calculated authoritatively on the backend using integer paise arithmetic.
- Frontend clients do not calculate authoritative financial figures or perform raw record aggregations.

---

## 9. Report Publication, Export Security & Formula Injection Protections (Phase 6)

### 9.1 Publication Lifecycle & Gatekeeping Security
- **Draft Barrier**: Reports generated via `POST /api/admin/reports/generate` are initialized with `isPublished: false`.
- **Zero-Information 404 Guard**: Public queries to `/api/public/reports/:billingPeriod` or file downloads for unpublished or non-existent cycles return HTTP 404 (`Report not found or not published`). The server does not disclose whether a draft exists.
- **Cache Invalidation & Revocation Headers**: All public report and export responses enforce non-cacheable headers:
  ```http
  Cache-Control: no-cache, no-store, must-revalidate, private
  Pragma: no-cache
  Expires: 0
  ```
  When an administrator unpublishes a cycle, access is immediately revoked across all subsequent requests without browser or intermediate reverse-proxy caching delays.

### 9.2 Authoritative In-Memory Generation & Privacy Boundary
- **Backend Authority**: PDF and CSV exports are generated strictly in-memory using authoritative server-side snapshots. Frontend clients cannot submit figures or override financial totals.
- **Data Anonymization**: Exports include only aggregated cost-center totals, category breakdown distributions, and macro payment status indicators. Private individual transaction rows, merchant notes, payment account identifiers, student email addresses, and receipt references are completely scrubbed.
- **No Filesystem Footprint**: PDF binary streams are piped in-memory using `pdfkit` buffers. No unmanaged temporary files are created on disk, eliminating local file disclosure risks.

### 9.3 CSV Formula Injection Defense (CWE-1236)
- **Cell Sanitization**: To protect users opening CSV files in Microsoft Excel, Google Sheets, or LibreOffice, all exported text values are passed through `sanitizeCsvCell`:
  - If a cell's string content starts with `= `, `+`, `-`, `@`, `\t`, or `\r` (and is not a valid decimal number), it is prefixed with a single quote `'` to force spreadsheet engines to treat it as raw text.
  - All values containing commas, quotes, or newlines are escaped in RFC 4180 quotes (`"..."`) with internal quotes doubled (`""`).
- **Character Encoding**: CSV streams begin with the UTF-8 Byte Order Mark (`\uFEFF`) to prevent character encoding confusion and ensure correct symbol rendering across platforms.

### 9.4 Safe Download Headers & Filename Sanitization
- **Strict Content Types**:
  - PDF: `Content-Type: application/pdf`
  - CSV: `Content-Type: text/csv; charset=utf-8`
- **Safe Content Disposition**: Headers use explicit filenames derived from validated `YYYY-MM` parameters:
  - Example: `Content-Disposition: attachment; filename="student-spend-report-2026-09.pdf"`
- **Path Traversal Defense**: The `billingPeriod` parameter is validated strictly against regex `^\d{4}-(0[1-9]|1[0-2])$` before forming filenames, eliminating path traversal (`../`) attacks.

---

## 10. User Management Security, Session Invalidation & Governance Controls (Phase 7)

### 10.1 Stateful Session Invalidation & Immediate Token Revocation
- **Limitation of Stateless JWTs**: Standard JWTs remain valid until their expiration timestamp (`exp`), meaning suspended users or compromised tokens could theoretically continue accessing protected routes until token expiration.
- **Server-Side Revocation Architecture**:
  - Every authenticated request verifies against the user document in MongoDB via `requireAuthenticatedUser`.
  - The `User` model maintains `tokenVersion` (integer) and `sessionsRevokedAt` (timestamp).
  - When sessions are revoked or an account is suspended, the backend atomically increments `tokenVersion` and sets `sessionsRevokedAt = new Date()`.
  - If a token's `tokenVersion` is lower than the database record or its issuance time (`iat`) predates `sessionsRevokedAt`, the request is immediately rejected with HTTP 401 (`SESSION_REVOKED`).

### 10.2 Administrative Governance & Self-Lockout Defenses
- **Anti-Self-Suspension Barrier**: A Super Admin cannot suspend or deactivate their own active account (`400 Bad Request`).
- **Last Active Administrator Protection**: The system queries active administrator counts before any status modification (`await User.countDocuments({ role: 'super_admin', status: 'active' })`). If only one active Super Admin remains, suspension is rejected (`400 Bad Request`), preventing complete administrative lockout.
- **Privilege Escalation Prevention**: The `role` attribute is strictly immutable from public user endpoints. Only internal CLI scripts (`seedAdmin.ts`) can provision `super_admin` accounts.

### 10.3 Financial Data Retention & Safe Deactivation
- **No Cascade Deletion**: Account suspension does not trigger cascading deletion of recorded hostel fee receipts, mess attendance logs, or outside expenses. Historical financial records retain their original creator foreign keys for immutable auditability.
- **Privacy Safeguard**: Email addresses and account details of registered users are accessible strictly within the authorized Super Admin interface (`/api/admin/users`). Public endpoints never expose user registries.

### 10.4 Cryptographic Audit Log Immutability
- **Append-Only Architecture**: The `auditLogs` collection strictly prohibits mutation (`PUT`, `PATCH`) or deletion (`DELETE`).
- **Comprehensive Traceability**: Every administrative status change, session invalidation, and budget update logs the performer ID, performer email, action, entity type, changes summary, client IP address, and user agent.
- **Sensitive Payload Scrubbing**: Passwords, hashes, cookie values, and JWT secrets are never written to audit records.




