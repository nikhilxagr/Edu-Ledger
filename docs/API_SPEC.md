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
| **Public Reports** | `GET /api/public/dashboard` | Allowed | Allowed | Allowed |
| | `GET /api/public/reports` | Allowed | Allowed | Allowed |
| | `GET /api/public/reports/:period` | Allowed | Allowed | Allowed |
| | `GET /api/public/reports/:period/pdf` | Allowed | Allowed | Allowed |
| | `GET /api/public/reports/:period/csv` | Allowed | Allowed | Allowed |
| **Admin Reports** | `GET /api/admin/reports` | Denied | Denied | Allowed |
| | `POST /api/admin/reports/generate` | Denied | Denied | Allowed |
| | `GET /api/admin/reports/:period` | Denied | Denied | Allowed |
| | `POST /api/admin/reports/:period/publish` | Denied | Denied | Allowed |
| | `POST /api/admin/reports/:period/unpublish` | Denied | Denied | Allowed |
| | `POST /api/admin/reports/:period/republish` | Denied | Denied | Allowed |
| | `GET /api/admin/reports/:period/pdf` | Denied | Denied | Allowed |
| | `GET /api/admin/reports/:period/csv` | Denied | Denied | Allowed |
| | `GET /api/admin/reports/:period/history` | Denied | Denied | Allowed |
| **Admin Hostel** | `GET /api/admin/hostel-fees` | Denied | Denied | Allowed |
| | `POST /api/v1/admin/hostel-fees` | Denied | Denied | Allowed |
| | `PATCH /api/v1/admin/billing-periods/:period/hostel-fee` | Denied | Denied | Allowed |
| **Admin Mess** | `GET /api/v1/admin/mess/period/:period` | Denied | Denied | Allowed |
| | `PUT /api/v1/admin/mess/period/:period/mode` | Denied | Denied | Allowed |
| | `POST /api/v1/admin/mess/fixed` | Denied | Denied | Allowed |
| | `GET/POST /api/v1/admin/mess/daily` | Denied | Denied | Allowed |
| | `PUT/DELETE /api/v1/admin/mess/daily/:id` | Denied | Denied | Allowed |
| **Outside Expenses**| `GET/POST /api/v1/admin/outside-expenses` | Denied | Denied | Allowed |
| | `PUT/DELETE /api/v1/admin/outside-expenses/:id`| Denied | Denied | Allowed |
| **Budgets** | `GET/POST /api/admin/budgets` | Denied | Denied | Allowed |
| | `GET/PATCH/DELETE /api/admin/budgets/:period` | Denied | Denied | Allowed |
| **Analytics & Pub** | `GET /api/admin/analytics/dashboard` | Denied | Denied | Allowed |
| | `POST /api/admin/analytics/publish` | Denied | Denied | Allowed |
| **Audit & Settings**| `GET /api/admin/audit-logs` | Denied | Denied | Allowed |
| | `GET/PUT /api/admin/settings` | Denied | Denied | Allowed |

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

### 3.6 Super Admin Monthly Budget Management (`/api/admin/budgets`)

#### `GET /api/admin/budgets`
- **Description**: Returns all configured monthly budgets sorted chronologically descending (`billingPeriod: -1`).
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "_id": "6711a1234567890abcdef001",
        "billingPeriod": "2026-10",
        "totalBudgetPaise": 800000,
        "categoryBudgetsPaise": {
          "hostelAccommodation": 260000,
          "hostelMess": 320000,
          "restaurants": 80000,
          "street_food": 50000,
          "online_order": 50000,
          "groceries": 40000
        },
        "notes": "Mid-term examination target",
        "createdAt": "2026-10-01T00:00:00.000Z",
        "updatedAt": "2026-10-01T00:00:00.000Z"
      }
    ]
  }
  ```

#### `GET /api/admin/budgets/:billingPeriod`
- **Description**: Fetches the budget record for a specific billing period.
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Response (200 OK)**: Single budget document or `404 Not Found`.

#### `POST /api/admin/budgets`
- **Description**: Creates a new monthly budget record for an unconfigured billing period. Enforces unique constraint on `billingPeriod` (409 Conflict if already exists).
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `createBudgetSchema`)**:
  ```json
  {
    "billingPeriod": "2026-10",
    "totalBudgetPaise": 800000,
    "categoryBudgetsPaise": {
      "hostelAccommodation": 260000,
      "hostelMess": 320000,
      "restaurants": 80000,
      "street_food": 50000
    },
    "notes": "Target for October"
  }
  ```
- **Response (201 Created)**: Returns created budget and writes to `AuditLog`.

#### `PATCH /api/admin/budgets/:billingPeriod`
- **Description**: Updates total budget or category allocations for the specified month.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `updateBudgetSchema`)**:
  ```json
  {
    "totalBudgetPaise": 850000,
    "categoryBudgetsPaise": {
      "groceries": 60000
    },
    "notes": "Updated groceries allocation"
  }
  ```
- **Response (200 OK)**: Returns updated budget and writes to `AuditLog`.

#### `DELETE /api/admin/budgets/:billingPeriod`
- **Description**: Removes the budget for the specified month.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Response (200 OK)**: `{ "success": true, "message": "Budget deleted successfully" }` and writes to `AuditLog`.

---

### 3.7 Super Admin Analytics & Dashboard (`/api/admin/analytics`)

#### `GET /api/admin/analytics/dashboard`
- **Description**: Returns authoritative, backend-calculated financial analytics for the specified billing period. Includes all 9 KPIs, payment status separation, daily run rates, cost centers, category breakdowns, month-over-month comparisons, budget variances, and deterministic observations.
- **Permission**: Super Admin (`requireSuperAdmin`)
- **Query Params**: `billingPeriod=YYYY-MM` (e.g., `2026-10`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "billingPeriod": "2026-10",
      "kpis": {
        "hostelAccommodationPaise": 260000,
        "messExpenditurePaise": 320000,
        "outsideSpendingPaise": 120000,
        "totalRecognizedExpenditurePaise": 700000,
        "monthlyBudgetPaise": 800000,
        "remainingBudgetPaise": 100000,
        "budgetUtilizationPct": 87.5,
        "isOverBudget": false,
        "averageDailySpendingPaise": 38888,
        "averageDailySpendingExplanation": "Calculated across 18 elapsed days in October 2026 (₹7,000.00 / 18 days)",
        "daysElapsed": 18,
        "highestSpendingDay": {
          "date": "2026-10-01",
          "amountPaise": 260000,
          "hasSpending": true
        }
      },
      "paymentStatus": {
        "amountChargedPaise": 580000,
        "amountPaidPaise": 580000,
        "outstandingAmountPaise": 0,
        "recognizedExpenditurePaise": 700000
      },
      "charts": {
        "dailySpendingTrend": [
          { "date": "2026-10-01", "accommodationPaise": 260000, "messPaise": 0, "outsidePaise": 0, "totalPaise": 260000 }
        ],
        "weeklySummary": [
          { "weekLabel": "Week 1", "startDate": "2026-10-01", "endDate": "2026-10-07", "totalPaise": 260000 }
        ],
        "costCenterBreakdown": [
          { "name": "Hostel Accommodation", "amountPaise": 260000, "percentage": 37.14 },
          { "name": "Mess Expenditure", "amountPaise": 320000, "percentage": 45.71 },
          { "name": "Outside Spending", "amountPaise": 120000, "percentage": 17.14 }
        ],
        "outsideCategoryBreakdown": [
          { "category": "street_food", "amountPaise": 120000, "percentage": 100 }
        ]
      },
      "monthOverMonth": {
        "currentPeriod": "2026-10",
        "previousPeriod": "2026-09",
        "hasPreviousData": true,
        "currentTotalPaise": 700000,
        "previousTotalPaise": 650000,
        "absoluteChangePaise": 50000,
        "percentageChange": 7.69,
        "trend": "increased"
      },
      "categoryBudgetProgress": [
        {
          "category": "restaurants",
          "limitPaise": 80000,
          "spentPaise": 50000,
          "remainingPaise": 30000,
          "utilizationPct": 62.5,
          "isOverBudget": false
        }
      ],
      "observations": [
        { "id": "budget-status", "type": "info", "text": "Spending is currently within the configured monthly budget (87.5% utilized)." },
        { "id": "mom-total", "type": "warning", "text": "Total spending increased by 7.7% (+₹500.00) compared to previous month (2026-09)." }
      ],
      "publicationStatus": {
        "isPublished": false,
        "publishedAt": null
      }
    }
  }
  ```

#### `POST /api/admin/analytics/publish`
- **Description**: Toggles publication status of a monthly cycle. When `publish: true`, public visitors can view the aggregated dashboard; when `publish: false`, public access is barred behind a draft state.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `publishReportSchema`)**:
  ```json
  {
    "billingPeriod": "2026-10",
    "publish": true
  }
  ```
- **Response (200 OK)**: Returns updated `PublishedReport` record and writes to `AuditLog`.

---

### 3.8 Public Aggregate Analytics (`/api/public`)

#### `GET /api/public/dashboard`
- **Description**: Returns published, anonymized aggregate analytics for public visitors and registered students.
- **Permission**: Public Visitor / Registered User / Super Admin (no credentials required)
- **Query Params**: `billingPeriod=YYYY-MM`
- **Privacy & Draft Guard**:
  - If the period is **NOT published**, returns:
    ```json
    {
      "success": true,
      "data": {
        "billingPeriod": "2026-10",
        "isPublished": false,
        "message": "Financial data for 2026-10 is currently in draft status and awaiting administrator review."
      }
    }
    ```
    Zero private expenses, receipts, payment details, or intermediate totals are leaked.
  - If the period is **published**, returns identical anonymized KPI cards, charts, and observations without exposing individual transactional rows or student metadata.

#### `GET /api/public/reports`
- **Description**: Lists all explicitly published monthly reports. Unpublished or draft reports are strictly excluded.
- **Permission**: Public Visitor / Registered User / Super Admin
- **Response Headers**: `Cache-Control: no-cache, no-store, must-revalidate, private`
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": [
      {
        "billingPeriod": "2026-10",
        "isPublished": true,
        "version": 1,
        "generatedAt": "2026-10-18T10:00:00.000Z",
        "publishedAt": "2026-10-18T12:00:00.000Z",
        "totalExpensePaise": 700000,
        "totalBudgetPaise": 800000
      }
    ]
  }
  ```

#### `GET /api/public/reports/:billingPeriod`
- **Description**: Fetches published financial statement details for the specified cycle.
- **Permission**: Public Visitor / Registered User / Super Admin
- **Behavior**: If the cycle is unpublished or non-existent, responds with `404 Not Found` to prevent revealing private draft existence.

#### `GET /api/public/reports/:billingPeriod/pdf`
- **Description**: Generates and downloads the verified, print-ready PDF statement.
- **Permission**: Public Visitor / Registered User / Super Admin (only for published reports; 404 for drafts)
- **Headers**:
  - `Content-Type: application/pdf`
  - `Content-Disposition: attachment; filename="student-spend-report-YYYY-MM.pdf"`
  - `Cache-Control: no-cache, no-store, must-revalidate, private`

#### `GET /api/public/reports/:billingPeriod/csv`
- **Description**: Generates and downloads the verified CSV statement with RFC 4180 compliance, UTF-8 BOM, and formula-injection defenses.
- **Permission**: Public Visitor / Registered User / Super Admin (only for published reports; 404 for drafts)
- **Headers**:
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="student-spend-report-YYYY-MM.csv"`
  - `Cache-Control: no-cache, no-store, must-revalidate, private`

---

### 3.9 Super Admin Audit Logs & Application Settings

#### `GET /api/admin/audit-logs`
- **Description**: Returns paginated, immutable audit logs with filter criteria (entityType, action, date range).
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `GET /api/admin/settings`
- **Description**: Retrieves system configurations, including default hostel fee (₹2,600) and default meal rates.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `PUT /api/admin/settings`
- **Description**: Updates system configurations. Logs action to audit trail.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)

---

### 3.10 Super Admin Reports & Publishing Portal (`/api/admin/reports`)

#### `GET /api/admin/reports`
- **Description**: Returns all monthly reports (drafts and published) with real-time stale detection flags.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `POST /api/admin/reports/generate`
- **Description**: Generates an authoritative draft report snapshot from live financial records.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Request Body (Zod: `generateReportBodySchema`)**:
  ```json
  {
    "billingPeriod": "2026-10",
    "notes": "Draft generated prior to committee review"
  }
  ```
- **Response (201 Created)**: Returns generated report and logs `CREATE` audit event.

#### `GET /api/admin/reports/:billingPeriod`
- **Description**: Retrieves detailed report snapshot, live comparison figures, and stale indicator.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `POST /api/admin/reports/:billingPeriod/publish`
- **Description**: Publishes the report, updates version and publication timestamp, making it accessible on public endpoints.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Response (200 OK)**: Returns published report and logs `PUBLISH` audit event.

#### `POST /api/admin/reports/:billingPeriod/unpublish`
- **Description**: Reverts published report to draft status. Immediately revokes public viewing and download access.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)
- **Response (200 OK)**: Returns updated report and logs `UNPUBLISH` audit event.

#### `POST /api/admin/reports/:billingPeriod/republish`
- **Description**: Refreshes snapshot figures from live records, increments version, and updates publication timestamp.
- **Permission**: Super Admin (`requireSuperAdmin`, `csrfOriginProtection`)

#### `GET /api/admin/reports/:billingPeriod/pdf`
- **Description**: Downloads PDF statement preview for Super Admin (watermarked/badged as DRAFT if unpublished).
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `GET /api/admin/reports/:billingPeriod/csv`
- **Description**: Downloads complete CSV statement for Super Admin.
- **Permission**: Super Admin (`requireSuperAdmin`)

#### `GET /api/admin/reports/:billingPeriod/history`
- **Description**: Returns chronological audit events for this specific billing report.
- **Permission**: Super Admin (`requireSuperAdmin`)

---

### 3.11 Super Admin User Management & Session Revocation (`/api/admin/users`)

#### `GET /api/admin/users`
- **Description**: Paginated list of registered student and admin accounts with server-side search, filtering, and sorting.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`)
- **Query Parameters**:
  - `page` (default: 1, min: 1)
  - `limit` (default: 10, min: 1, max: 100)
  - `search` (optional string, matches `displayName` or `email`)
  - `status` (`'all' | 'active' | 'suspended'`, default: `'all'`)
  - `role` (`'all' | 'super_admin' | 'public_user'`, default: `'all'`)
  - `sortBy` (`'createdAt' | 'displayName' | 'email' | 'lastLoginAt' | 'status' | 'role'`, default: `'createdAt'`)
  - `sortOrder` (`'asc' | 'desc'`, default: `'desc'`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "users": [
        {
          "_id": "6ad4dcefff7fcb7d1dcb896c",
          "displayName": "Aarav Sharma",
          "email": "aarav.sharma@college.edu",
          "role": "public_user",
          "status": "active",
          "tokenVersion": 0,
          "createdAt": "2026-10-18T12:00:00.000Z",
          "updatedAt": "2026-10-18T12:00:00.000Z"
        }
      ],
      "pagination": { "total": 1, "page": 1, "limit": 10, "totalPages": 1 },
      "stats": { "total": 1, "active": 1, "suspended": 0, "admins": 1 }
    }
  }
  ```

#### `GET /api/admin/users/:userId`
- **Description**: Retrieves single user details and their recent audit history.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "user": { ... },
      "recentActivity": [ ... ]
    }
  }
  ```

#### `PATCH /api/admin/users/:userId/status`
- **Description**: Suspends or reactivates an account.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`, `csrfOriginProtection`)
- **Body**:
  ```json
  {
    "status": "suspended",
    "reason": "Policy violation"
  }
  ```
- **Security Protections**:
  - Prohibits administrative self-suspension (returns `400 Bad Request`).
  - Prohibits suspending the last active Super Admin account (returns `400 Bad Request`).
  - Suspending an account automatically terminates its active sessions by incrementing `tokenVersion`.
  - Logs `UPDATE` audit event to `AuditLog`.
- **Response (200 OK)**: Returns updated safe user object.

#### `POST /api/admin/users/:userId/revoke-sessions`
- **Description**: Immediately invalidates all active JWT sessions across devices by incrementing `tokenVersion` and updating `sessionsRevokedAt`.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`, `csrfOriginProtection`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "message": "All active sessions for user aarav.sharma@college.edu have been revoked.",
    "sessionsRevokedAt": "2026-10-18T14:50:00.000Z"
  }
  ```

---

### 3.12 Super Admin Audit Log Viewer (`/api/admin/audit-logs`)

#### `GET /api/admin/audit-logs`
- **Description**: Paginated, filterable timeline of all administrative operations, rate changes, mess toggles, and report publications.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`)
- **Query Parameters**:
  - `page` (default: 1)
  - `limit` (default: 20)
  - `search` (optional string, matches changesSummary, performerEmail, entityId, ipAddress)
  - `action` (`'all' | 'CREATE' | 'UPDATE' | 'DELETE' | 'PUBLISH' | 'UNPUBLISH' | 'LOGIN' | 'SETTINGS_CHANGE'`)
  - `entityType` (`'all' | 'hostel_fee' | 'mess_log' | 'outside_expense' | 'budget' | 'billing_period' | 'published_report' | 'user' | 'setting' | 'system'`)
  - `startDate` (ISO 8601 date string)
  - `endDate` (ISO 8601 date string, verified `startDate <= endDate`)
  - `sortBy` (`'timestamp'`)
  - `sortOrder` (`'asc' | 'desc'`)
- **Response (200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "logs": [
        {
          "_id": "6ad4de09bf42fdce7b1b7836",
          "action": "UPDATE",
          "entityType": "user",
          "entityId": "6ad4dcefff7fcb7d1dcb896c",
          "performedBy": "6ad4de09bf42fdce7b1b7830",
          "performerEmail": "admin@college.edu",
          "changesSummary": "User priya.verma@college.edu status changed from 'active' to 'suspended'.",
          "details": { ... },
          "ipAddress": "127.0.0.1",
          "timestamp": "2026-10-18T14:50:00.000Z"
        }
      ],
      "pagination": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 },
      "stats": { "totalEvents": 1, "createEvents": 0, "updateEvents": 1, "deleteEvents": 0, "loginEvents": 0 }
    }
  }
  ```

#### `GET /api/admin/audit-logs/stats`
- **Description**: Returns summary event counts grouped by action and entity type.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`)

#### `GET /api/admin/audit-logs/:logId`
- **Description**: Returns detailed payload of a single audit event.
- **Permission**: Super Admin (`requireAuthenticatedUser`, `requireSuperAdmin`)
- **Immutability Standard**: No `PUT`, `PATCH`, or `DELETE` endpoints exist for audit logs. Records are strictly append-only.

