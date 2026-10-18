# API Specification: Student Spend Tracker

## 1. Global API Conventions & Standards

- **Base URL**: `/api/v1`
- **Transport**: HTTPS with TLS 1.3
- **Data Format**: `application/json` (unless downloading binary `.pdf` or text `.csv`)
- **Authentication**: JWT token transported via `HttpOnly`, `Secure`, `SameSite=Lax` cookie named `jwt_token`.
- **Response Format**:
  - Success envelope:
    ```json
    {
      "success": true,
      "data": { ... },
      "meta": { "page": 1, "limit": 20, "total": 100 } // optional pagination
    }
    ```
  - Error envelope:
    ```json
    {
      "success": false,
      "error": {
        "code": "VALIDATION_ERROR",
        "message": "Invalid request parameters provided",
        "details": [
          { "field": "amount", "issue": "Expected positive number in INR" }
        ]
      }
    }
    ```
- **HTTP Status Codes**:
  - `200 OK`: Request succeeded.
  - `201 Created`: Resource successfully created.
  - `400 Bad Request`: Validation failure (Zod validation errors).
  - `401 Unauthorized`: Unauthenticated / missing or invalid JWT.
  - `403 Forbidden`: Authenticated user lacks required permissions.
  - `404 Not Found`: Resource does not exist.
  - `409 Conflict`: Business rule violation (e.g. duplicate meal log, conflicting mess billing mode).
  - `429 Too Many Requests`: Rate limit exceeded.
  - `500 Internal Server Error`: Unexpected server exception.

---

## 2. Role-Based Access Control (RBAC) Matrix

| Endpoint Group | Method & Route | Public Visitor | Registered User | Super Admin |
|---|---|:---:|:---:|:---:|
| **Auth** | `POST /api/v1/auth/signup` | Allowed | Denied | Denied |
| | `POST /api/v1/auth/login` | Allowed | Allowed | Allowed |
| | `POST /api/v1/admin/auth/login` | Allowed | Denied | Allowed |
| | `POST /api/v1/auth/logout` | Denied | Allowed | Allowed |
| | `GET /api/v1/auth/me` | Denied | Allowed | Allowed |
| **Public Reports** | `GET /api/v1/public/dashboard` | Allowed | Allowed | Allowed |
| | `GET /api/v1/public/reports/monthly` | Allowed | Allowed | Allowed |
| | `GET /api/v1/public/reports/pdf` | Allowed | Allowed | Allowed |
| | `GET /api/v1/public/reports/csv` | Allowed | Allowed | Allowed |
| **Admin Hostel** | `GET /api/v1/admin/hostel-fees` | Denied | Denied | Allowed |
| | `POST /api/v1/admin/hostel-fees` | Denied | Denied | Allowed |
| | `PATCH /api/v1/admin/billing-periods/:period/hostel-fee` | Denied | Denied | Allowed |
| **Admin Mess** | `GET /api/v1/admin/mess/period/:period` | Denied | Denied | Allowed |
| | `PUT /api/v1/admin/mess/period/:period/mode` | Denied | Denied | Allowed |
| | `POST /api/v1/admin/mess/fixed` | Denied | Denied | Allowed |
| | `GET/POST /api/v1/admin/mess/daily` | Denied | Denied | Allowed |
| | `PUT/DELETE /api/v1/admin/mess/daily/:id` | Denied | Denied | Allowed |
| **Outside Expenses**| `GET/POST /api/v1/admin/outside-expenses` | Denied | Denied | Allowed |
| | `PUT/DELETE /api/v1/admin/outside-expenses/:id`| Denied | Denied | Allowed |
| **Budgets** | `GET/PUT /api/v1/admin/budgets/:period` | Denied | Denied | Allowed |
| **Analytics & Pub** | `GET /api/v1/admin/analytics/*` | Denied | Denied | Allowed |
| | `POST /api/v1/admin/billing-periods/:period/publish`| Denied | Denied | Allowed |
| **Audit & Settings**| `GET /api/v1/admin/audit-logs` | Denied | Denied | Allowed |
| | `GET/PUT /api/v1/admin/settings` | Denied | Denied | Allowed |

---

## 3. Detailed Endpoint Contracts

### 3.0 System Health & Readiness Probes

#### `GET /api/health` (and `/health`)
- **Description**: Process liveness probe confirming that the Express event loop and HTTP server are active.
- **Permission**: Public / Monitoring Probes
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "status": "pass",
      "timestamp": "2026-10-18T03:22:00.000Z",
      "uptimeSeconds": 350,
      "environment": "development",
      "service": "student-spend-tracker-backend",
      "version": "1.0.0"
    }
  }
  ```

#### `GET /api/health/ready`
- **Description**: Dependency readiness probe verifying that required persistent data stores (MongoDB) are connected. Does not leak connection strings or infrastructure secrets.
- **Permission**: Public / Orchestrator Readiness Check
- **Response (200 OK when connected)**:
  ```json
  {
    "success": true,
    "data": {
      "status": "pass",
      "database": {
        "status": "connected"
      },
      "timestamp": "2026-10-18T03:22:00.000Z"
    }
  }
  ```
- **Response (503 Service Unavailable when disconnected)**:
  ```json
  {
    "success": false,
    "error": {
      "code": "SERVICE_UNAVAILABLE",
      "message": "Required dependency (MongoDB) is not ready",
      "details": [
        {
          "field": "database",
          "issue": "Database connection state is 'disconnected'"
        }
      ]
    },
    "data": {
      "status": "fail",
      "database": {
        "status": "disconnected"
      },
      "timestamp": "2026-10-18T03:22:00.000Z"
    }
  }
  ```

### 3.1 Authentication & Identity Endpoints

All authentication endpoints are mounted consistently under `/api/auth` and `/api/v1/auth`.

#### `POST /api/auth/signup`
- **Description**: Registers a public student/viewer account. Role is strictly forced to `public_user` regardless of client payload. Sets HttpOnly session cookie `sst_auth_token`.
- **Permission**: Public (Rate-limited to 15 attempts / 15 min)
- **Request Body (Zod: `signupSchema`)**:
  ```json
  {
    "displayName": "Aarav Sharma",
    "email": "aarav.sharma@college.edu",
    "password": "StrongStudentPass123!"
  }
  ```
- **Response (201 Created)**: Sets `sst_auth_token` HttpOnly cookie and returns safe user profile:
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "_id": "6711fe981234567890abcdef",
        "displayName": "Aarav Sharma",
        "email": "aarav.sharma@college.edu",
        "role": "public_user",
        "status": "active"
      }
    },
    "message": "Account registered successfully."
  }
  ```

#### `POST /api/auth/login`
- **Description**: Standard user login for registered students and admins. Verifies Argon2id password hash, checks account status, and sets HttpOnly cookie.
- **Permission**: Public (Rate-limited to 15 attempts / 15 min)
- **Request Body (Zod: `loginSchema`)**:
  ```json
  {
    "email": "aarav.sharma@college.edu",
    "password": "StrongStudentPass123!"
  }
  ```
- **Response (200 OK)**: Sets `sst_auth_token` HttpOnly cookie.

#### `POST /api/auth/admin/login`
- **Description**: Dedicated Super Admin login gateway. Verifies credentials AND enforces `role === 'super_admin'`. Non-admin accounts attempting this route are blocked with HTTP 403 Forbidden.
- **Permission**: Public (Rate-limited to 15 attempts / 15 min)
- **Request Body (Zod: `loginSchema`)**:
  ```json
  {
    "email": "admin@studenttracker.local",
    "password": "SuperAdminSecretPassword123!"
  }
  ```
- **Response (200 OK)**: Sets `sst_auth_token` HttpOnly cookie and writes an audit log entry.
- **Response (403 Forbidden - Non-Admin)**:
  ```json
  {
    "success": false,
    "error": {
      "code": "FORBIDDEN",
      "message": "Access denied: Super Admin credentials required."
    }
  }
  ```

#### `POST /api/auth/logout`
- **Description**: Clears the HttpOnly session cookie and invalidates client session.
- **Permission**: Public / Authenticated
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": null,
    "message": "Logged out successfully."
  }
  ```

#### `GET /api/auth/me`
- **Description**: Returns the verified profile and role of the currently authenticated session via cookie or Bearer token.
- **Permission**: Authenticated (`requireAuthenticatedUser`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "user": {
        "_id": "6711fe981234567890abcdef",
        "displayName": "Aarav Sharma",
        "email": "aarav.sharma@college.edu",
        "role": "public_user",
        "status": "active"
      }
    }
  }
  ```
- **Response (401 Unauthorized - Missing / Expired Session)**:
  ```json
  {
    "success": false,
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Authentication required. Please log in to proceed."
    }
  }
  ```

#### `GET /api/auth/admin/verify`
- **Description**: Administrative verification probe guarding Super Admin client routing.
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "verified": true,
      "role": "super_admin",
      "user": { ... }
    },
    "message": "Super Admin authorization confirmed."
  }
  ```

---

### 3.2 Public Reporting Endpoints (Read-Only)

#### `GET /api/v1/public/dashboard`
- **Description**: Retrieves high-level metrics and visual data for the most recently published billing period.
- **Permission**: Public
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "billingPeriod": "2026-10",
      "publishedAt": "2026-10-15T18:00:00.000Z",
      "currency": "INR",
      "totals": {
        "totalExpense": 6850.00,
        "hostelAccommodationFee": 2600.00,
        "hostelMessExpense": 2800.00,
        "outsideExpense": 1450.00
      },
      "outsideSpendingBreakdown": [
        { "category": "street_food", "amount": 420.00 },
        { "category": "online_order", "amount": 650.00 },
        { "category": "groceries", "amount": 380.00 }
      ],
      "dailyTrend": [
        { "date": "2026-10-01", "total": 2600.00, "type": "hostel_fee" },
        { "date": "2026-10-02", "total": 120.00, "type": "outside" }
      ]
    }
  }
  ```

#### `GET /api/v1/public/reports/monthly?period=YYYY-MM`
- **Description**: Fetches aggregated monthly report for a specific period. Returns 404/403 if period is unpublished.
- **Permission**: Public

#### `GET /api/v1/public/reports/pdf?period=YYYY-MM`
- **Description**: Streams a verified server-generated PDF expense report for a published period.
- **Permission**: Public
- **Response Headers**: `Content-Type: application/pdf`, `Content-Disposition: inline; filename="Report-2026-10.pdf"`

#### `GET /api/v1/public/reports/csv?period=YYYY-MM`
- **Description**: Streams a verified server-generated CSV expense summary for a published period.
- **Permission**: Public
- **Response Headers**: `Content-Type: text/csv`, `Content-Disposition: attachment; filename="Report-2026-10.csv"`

---

### 3.3 Super Admin Hostel Fee Management (`/api/admin/hostel-fees`)

#### `GET /api/admin/hostel-fees`
- **Description**: Lists all hostel fee records across billing periods, sorted newest first. Includes amount in integer paise, payment status, and baseline override indicator.
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Query Params**: `billingPeriod=YYYY-MM`, `status=pending|paid|waived` (optional)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "records": [
        {
          "_id": "6711fe981234567890abcdef",
          "billingPeriod": "2026-10",
          "amountPaise": 260000,
          "status": "pending",
          "isOverridden": false,
          "remarks": "Standard room allotment"
        }
      ]
    }
  }
  ```

#### `POST /api/admin/hostel-fees`
- **Description**: Creates a hostel fee record for a specific billing period. Enforces default baseline of ₹2,600 (`260000` paise) if amount is omitted. Prevents duplicate records for the same period with 409 Conflict.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `createHostelFeeSchema`)**:
  ```json
  {
    "billingPeriod": "2026-11",
    "amountPaise": 260000,
    "status": "pending",
    "remarks": "Standard term accommodation charge"
  }
  ```
- **Response (201 Created)**: Returns created record and writes to `AuditLog`.

#### `PATCH /api/admin/hostel-fees/:id`
- **Description**: Updates payment status (`paid`, `pending`, `waived`), payment details (`paidDate`, `receiptReference`), or overrides amount for an authorized fee record.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `updateHostelFeeSchema`)**:
  ```json
  {
    "status": "paid",
    "paidDate": "2026-10-05T10:00:00.000Z",
    "receiptReference": "REC-OCT-2026-001",
    "remarks": "Paid via SBI Collect"
  }
  ```
- **Response (200 OK)**: Returns updated record and writes to `AuditLog`.

#### `DELETE /api/admin/hostel-fees/:id`
- **Description**: Deletes an authorized hostel fee record and creates an audit entry.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Response (200 OK)**: `{ "success": true, "data": null, "message": "Hostel fee record deleted successfully." }`

---

### 3.4 Super Admin Mess Management & Deduplication (`/api/admin/mess`)

#### `GET /api/admin/mess/periods`
- **Description**: Lists all mess billing periods with configured mode (`fixed` vs `per_meal`), rates, and calculated total expense.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `GET /api/admin/mess/periods/:period`
- **Description**: Retrieves single mess billing period configuration.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `POST /api/admin/mess/periods` & `PATCH /api/admin/mess/periods/:period`
- **Description**: Creates or updates mess billing period configuration.
  - When switching from `per_meal` to `fixed`, automatically executes bulk recalculation setting all meal records in the period to `isChargeable: false, costPaise: 0`, preventing double-counting against the fixed fee.
  - When switching from `fixed` to `per_meal`, recalculates meals to chargeable rates based on attendance.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `messPeriodSchema` / `updateMessPeriodSchema`)**:
  ```json
  {
    "billingPeriod": "2026-10",
    "billingMode": "fixed",
    "fixedFeePaise": 320000,
    "fixedPaymentStatus": "paid",
    "ratesPaise": {
      "breakfast": 3000,
      "lunch": 5000,
      "snacks": 2000,
      "dinner": 5000
    },
    "remarks": "October fixed dining subscription"
  }
  ```
- **Response (200 OK)**: Returns updated period and writes to `AuditLog`.

#### `GET /api/admin/mess/meals`
- **Description**: Lists meal consumption records with optional filters.
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Query Params**: `billingPeriod=YYYY-MM`, `date=YYYY-MM-DD`, `mealType=lunch`, `attended=true|false`

#### `POST /api/admin/mess/meals`
- **Description**: Logs a single meal attendance record.
  - Enforces compound uniqueness on `{ billingPeriod, date, mealType }` (409 Conflict on duplicate).
  - Anti-duplication guarantee: If the billing period is configured as `fixed`, meal is created with `isChargeable: false` and `costPaise: 0`.
  - In `per_meal` mode, attended meal charges `ratePaise`; skipped meal (`attended: false`) charges `0` paise.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `createMealRecordSchema`)**:
  ```json
  {
    "billingPeriod": "2026-10",
    "date": "2026-10-18",
    "mealType": "lunch",
    "ratePaise": 5000,
    "attended": true,
    "notes": "Sunday special meal"
  }
  ```
- **Response (201 Created)**: Returns created meal record and writes to `AuditLog`.

#### `PATCH /api/admin/mess/meals/:id`
- **Description**: Updates meal record (attendance, rate, notes) and recalculates period total if chargeable.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)

#### `DELETE /api/admin/mess/meals/:id`
- **Description**: Deletes meal record and recalculates period totals.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)

---

### 3.5 Super Admin Outside Spending (`/api/admin/outside-expenses`)

#### `GET /api/admin/outside-expenses`
- **Description**: Paginated query of outside expenditures with filtering by search term (regex), category, payment method, billing period, and date range. Includes aggregated total amount in integer paise.
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Query Params**:
  - `billingPeriod=YYYY-MM`
  - `search=string`
  - `category=restaurants|street_food|online_order|snacks|groceries|beverages|other`
  - `paymentMethod=cash|upi|debit_card|credit_card|net_banking`
  - `startDate=YYYY-MM-DD`, `endDate=YYYY-MM-DD`
  - `sortBy=date|amountPaise`, `sortOrder=asc|desc`
  - `page=number`, `limit=number`
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "expenses": [
        {
          "_id": "6711fe981234567890abcdef",
          "title": "Evening Tea & Snacks",
          "amountPaise": 12000,
          "category": "street_food",
          "date": "2026-10-18",
          "billingPeriod": "2026-10",
          "paymentMethod": "upi",
          "notes": "Study group snack"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 50,
        "total": 1,
        "totalPages": 1,
        "totalAmountPaise": 12000
      }
    }
  }
  ```

#### `GET /api/admin/outside-expenses/:id`
- **Description**: Retrieves single outside expense by ID.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `POST /api/admin/outside-expenses`
- **Description**: Creates a new outside expense. Validates positive integer paise and supported category/paymentMethod enums.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `createOutsideExpenseSchema`)**:
  ```json
  {
    "title": "Grocery Market Essentials",
    "amountPaise": 125000,
    "category": "groceries",
    "date": "2026-10-18",
    "paymentMethod": "upi",
    "notes": "Weekly fruits & oat milk"
  }
  ```
- **Response (201 Created)**: Returns created expense and writes to `AuditLog`.

#### `PATCH /api/admin/outside-expenses/:id`
- **Description**: Updates an existing outside expense and logs changes in `AuditLog`.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)

#### `DELETE /api/admin/outside-expenses/:id`
- **Description**: Deletes an outside expense and creates an audit entry.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)

---

### 3.6 Super Admin Budgets & Analytics

#### `GET /api/v1/admin/budgets/:period`
- **Description**: Fetches total budget, category allocations, and calculates variance against current period actuals.
- **Permission**: Super Admin

#### `PUT /api/v1/admin/budgets/:period`
- **Description**: Creates or updates monthly budget targets.
- **Permission**: Super Admin
- **Request Body (Zod: `BudgetSchema`)**:
  ```json
  {
    "totalBudget": 8000.00,
    "categoryBudgets": {
      "hostelAccommodation": 2600.00,
      "hostelMess": 3200.00,
      "restaurants": 800.00,
      "street_food": 500.00,
      "online_order": 500.00,
      "groceries": 400.00
    },
    "notes": "Strict target for mid-term exam month"
  }
  ```

#### `POST /api/v1/admin/billing-periods/:period/publish`
- **Description**: Publishes the monthly period, rendering its aggregated reports and downloads visible to Public Visitors and Registered Students.
- **Permission**: Super Admin
- **Request Body**: `{ "publish": true }`

---

### 3.7 Super Admin Audit Logs & Application Settings

#### `GET /api/v1/admin/audit-logs`
- **Description**: Returns paginated, immutable audit logs with filter criteria (entityType, action, date range).
- **Permission**: Super Admin

#### `GET /api/v1/admin/settings`
- **Description**: Retrieves system configurations, including default hostel fee (₹2,600) and default meal rates.
- **Permission**: Super Admin

#### `PUT /api/v1/admin/settings`
- **Description**: Updates system configurations. Logs action to audit trail.
- **Permission**: Super Admin
