# Product Specification: Student Spend Tracker

## 1. Document Overview & Metadata

- **Application Name**: Student Spend Tracker
- **Status**: Phase 0 — Architecture & Foundation Approved
- **Target Audience**: Students managing hostel accommodation and daily living expenses, institution administrators, and public observers.
- **Primary Currency**: Indian Rupee (INR - ₹), formatted strictly using the Indian numbering system (e.g., ₹2,600, ₹15,000, ₹1,25,000).

---

## 2. Executive Summary & Vision

The **Student Spend Tracker** is a production-oriented, secure MERN web application engineered to solve the complex financial tracking realities faced by students in hostel environments. Living as a student entails tracking recurring institutional fees, daily dining hall (mess) consumption, variable outside spending (street food, groceries, deliveries), and adhering to a strict monthly budget.

Unlike generic budgeting apps, Student Spend Tracker natively encapsulates:
1. **Hostel Accommodation Billing**: Independent from dining, initialized with a default fee of ₹2,600/month, preserved historically without retrospective contamination.
2. **Flexible Mess Billing Engine**: Supporting mutually exclusive fixed monthly mess rates vs. per-meal consumption logs (breakfast, lunch, evening snacks, dinner) with strict deduplication safeguards.
3. **Outside Spending Management**: Fine-grained categorization for food delivery, street food, groceries, and miscellaneous purchases.
4. **Publication-Controlled Transparency**: Enabling students and parents to view published, aggregated monthly expense reports and download verified PDF/CSV audits while maintaining strict role-based access control.

---

## 3. User Personas & Access Control Matrix

The application strictly defines and enforces **three distinct access levels**. Backend authorization is mandatory on every API route; UI element hiding is purely for user experience and never considered a security mechanism.

```
+-----------------------------------------------------------------------------------+
|                               USER ACCESS HIERARCHY                               |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  [ Level A: Public Visitor ]                                                      |
|   - Unauthenticated                                                               |
|   - Read-only access to published public dashboards & published monthly aggregates|
|   - Can download published monthly PDF / CSV reports                              |
|   - Cannot view unpublished drafts, audit logs, or private receipts               |
|                                                                                   |
|  [ Level B: Registered User (Student) ]                                           |
|   - Self-registered via public signup (`/api/v1/auth/signup`)                    |
|   - Read-only consumer role (`role: 'public_user'`)                               |
|   - Can view published reports, historical summaries, and personal profile        |
|   - STRICTLY CANNOT create, update, or delete any financial records               |
|   - Cannot access administrative routes or mutate any data                        |
|                                                                                   |
|  [ Level C: Super Admin ]                                                         |
|   - Dedicated administrative entry point (`/admin/login`)                         |
|   - Full administrative privileges (`role: 'super_admin'`)                        |
|   - Creates, edits, deletes financial records (hostel, mess, outside, budget)     |
|   - Manages billing modes, meal attendance rates, and fee schedules               |
|   - Controls publication status of monthly periods (Draft <-> Published)          |
|   - Audits all administrative mutations via immutable audit trail                 |
|   - Cannot be created via public registration (seeded via secure CLI/env)         |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```

### Detailed Permissions Table

| Capability | Public Visitor | Registered User | Super Admin |
|---|:---:|:---:|:---:|
| View Landing Page & Public Dashboards | ✅ | ✅ | ✅ |
| View Published Monthly Aggregates | ✅ | ✅ | ✅ |
| Download Published PDF / CSV Reports | ✅ | ✅ | ✅ |
| View Unpublished / Draft Monthly Records | ❌ | ❌ | ✅ |
| Register an Account | ✅ (Becomes User) | ❌ (Already reg) | ❌ (Seeded only) |
| Log In & Manage Profile | ❌ | ✅ | ✅ |
| Create / Edit Hostel Accommodation Fees | ❌ | ❌ | ✅ |
| Configure Mess Mode (Fixed vs Per-Meal) | ❌ | ❌ | ✅ |
| Log Daily Meals / Fixed Mess Charge | ❌ | ❌ | ✅ |
| Create / Edit / Delete Outside Expenses | ❌ | ❌ | ✅ |
| Set / Adjust Monthly & Category Budgets | ❌ | ❌ | ✅ |
| Publish / Unpublish Monthly Reports | ❌ | ❌ | ✅ |
| View System Audit Logs | ❌ | ❌ | ✅ |
| Manage System Settings & Default Rates | ❌ | ❌ | ✅ |

---

## 4. Functional Specifications by Module

### Module 1: Public Website & Public Dashboard
- **Landing Hero**: Overview of the student spend tracking philosophy, current active academic term, and quick navigation.
- **Published Aggregate Dashboard**:
  - Displays high-level stats for the latest published billing period: Total Monthly Spend, Hostel Fee, Mess Expense, Outside Spend, and Overall Budget Health.
  - Interactive Recharts visualization (Expense Breakdown Doughnut, Daily Spend Trend Line, Category Breakdown Bar).
  - Monthly period selector restricted strictly to periods where `isPublished: true`.
- **Security & Privacy Guard**: Zero private identifiers (passwords, emails, specific receipt attachments, vendor personal notes) are exposed on public endpoints. All data returned is aggregated or scrubbed.

### Module 2: Authentication & Session Management
- **Public Registration**:
  - Allows visitors to create a student/viewer account with full name, email, and password.
  - Role is automatically and immutably set to `'public_user'`.
  - Password hashing implemented via **Argon2id** (memory cost 65536 KiB, 3 iterations, 4 parallelism lanes).
- **Dual Login Experiences**:
  - **Student Login (`/login`)**: Regular user authentication for read-only viewing.
  - **Super Admin Login (`/admin/login`)**: Specialized administrative portal with enhanced rate-limiting (max 5 failed attempts per 15-minute window), distinct branding, and comprehensive audit trail logging on every attempt.
- **Session Tokens**: JWT stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies, protected against XSS and unauthorized cross-site transmission.

### Module 3: Monthly Hostel Fee Management
- **Default Monthly Fee**: Initialized at **₹2,600** per month.
- **Independence from Dining**: Hostel accommodation fees represent shelter, room utilities, and maintenance. Under no circumstances may accommodation fees be merged or conflated with mess charges.
- **Historical Immutability & Snapshotting**:
  - Updating the system's default fee (e.g., from ₹2,600 to ₹2,800 for a new academic year) **must never retroactively alter** historical monthly records.
  - Each monthly billing period (`YYYY-MM`) stores an explicit snapshot:
    `hostelFeeSnapshot: { rate: 2600, status: 'paid' | 'pending' | 'waived', paidDate: Date, remarks: string }`.
  - An effective date schedule (`HostelFeeSchedule`) manages future or past baseline rates.

### Module 4: Hostel Mess Management & Deduplication Engine
- **Mutually Exclusive Billing Modes**: For any given billing period (`YYYY-MM`), the mess operates in one of two modes:
  1. **Fixed Monthly Mess Fee**: A single recurring fee (e.g., ₹3,200/month) covering all meals.
  2. **Per-Meal Billing**: Dynamic billing calculated from daily logged meal attendance and consumption.
- **Meal Types**:
  - Breakfast
  - Lunch
  - Evening Snacks
  - Dinner
- **Deduplication & Anti-Double-Billing Safeguards**:
  - If a period is set to **Fixed Mode**, individual meal logs are either flagged as non-billable attendance or locked from accumulating financial charges.
  - If the administrator attempts to add a fixed mess expense while per-meal billing is active (or vice versa), the backend rejects the transaction with an HTTP 409 Conflict error unless the mode switch is explicitly resolved and logged.
  - Total mess expense for a period is computed deterministically:
    $$\text{Total Mess} = \begin{cases} \text{FixedMessFee.amount} & \text{if mode is Fixed} \\ \sum (\text{MealRate} \times \text{Attendance}) & \text{if mode is Per-Meal} \end{cases}$$

### Module 5: Outside Hostel Spending Tracker
- **Scope**: Tracks day-to-day student expenditures beyond the hostel walls.
- **Standardized Categories**:
  - `restaurants` (Dine-in, canteen meals)
  - `street_food` (Chai, samosa, local street vendors)
  - `online_order` (Zomato, Swiggy, Blinkit, Zepto)
  - `snacks` (Biscuits, chips, study munchies)
  - `groceries` (Fruits, milk, personal supplies)
  - `beverages` (Coffee, tea, juice, energy drinks)
  - `other` (Stationery, laundry, local transport, recharge)
- **Record Attributes**:
  - `title`: Short title (e.g., "Evening Samosa & Tea", "Monthly Groceries").
  - `amount`: Number in INR (positive integer or 2 decimal places).
  - `category`: Enum matching standardized categories.
  - `date`: Valid ISO Date (`YYYY-MM-DD`).
  - `billingPeriod`: Derived or explicit `YYYY-MM`.
  - `paymentMethod`: Enum (`cash`, `upi`, `debit_card`, `credit_card`, `net_banking`).
  - `notes`: Optional textual context.
  - `receiptUrl`: Optional sanitized URL/reference string.

### Module 6: Budget Management & Thresholds
- **Monthly Budget Setup**: Super Admin can establish an overall spending limit per billing period (e.g., ₹8,000 for October 2026).
- **Category-Level Budgets**: Optional allocation across categories (e.g., Accommodation: ₹2,600, Mess: ₹3,000, Outside Food: ₹1,500, Groceries & Other: ₹900).
- **Utilization & Variance Tracking**:
  - Actual spend vs Allocated budget calculation.
  - Percentage utilization ($(\text{Actual} / \text{Budget}) \times 100$).
  - Visual color indicators: Healthy (<80%), Warning (80%-99%), Exceeded (>=100%).

### Module 7: Monthly Analytics & Visualizations
- **Core Metrics**:
  - Overall Total Expenditure.
  - Accommodation vs. Mess vs. Outside Spend Distribution.
  - Daily Spending Velocity & Weekly Run-rate.
  - Category Breakdown (Pareto distribution of outside expenses).
  - Month-over-Month (MoM) Trend and Variance Analysis.
- **Charts (Recharts)**:
  - Stacked Area / Line chart for daily spending trends.
  - Donut / Pie chart for institutional vs outside spending ratio.
  - Horizontal Bar chart for top spending categories.
  - Budget vs Actual Comparative Bar chart.

### Module 8: PDF & CSV Report Generator
- **Server-Side Generation**: Built with standard, reliable server utilities (e.g., PDFKit for deterministic vector PDF rendering, Fast-CSV / json2csv for spreadsheet exports).
- **Structural Integrity**:
  - Clear header with institution/hostel name, billing period (`YYYY-MM`), generation timestamp, and publication status.
  - **Distinct Sections**:
    1. *Section A: Hostel Accommodation Charge* (clearly showing ₹2,600 rate snapshot, payment status, receipt ID).
    2. *Section B: Hostel Mess Charges* (identifying billing mode, fixed fee or itemized meal breakdown).
    3. *Section C: Outside Living Expenses* (itemized by category, payment method, date).
    4. *Section D: Financial Summary & Budget Utilization*.
- **Publication Gatekeeper**: Public requests for PDF/CSV must verify `isPublished === true`. Unauthorized requests return HTTP 403 Forbidden.

### Module 9: Super Admin Management Portal
- **Administrative Dashboard**: Real-time management of all records, publication toggle for billing cycles, quick entry forms for daily meals and outside expenses.
- **User Management**: Viewing registered students/visitors, monitoring active sessions, toggling user status (`active` / `suspended`).
- **Publication Control**: One-click transition of monthly billing periods from `Draft` to `Published` (with timestamp and admin signature), making reports visible to visitors.

### Module 10: Audit Logs & Application Settings
- **Immutable Audit Trail**:
  - Every create, update, delete, publish, and unpublish action performed by an administrator creates an unalterable `AuditLog` entry.
  - Records: Timestamp, Admin ID, Action Type, Entity Type, Entity ID, IP Address, User Agent, and a deep-diff JSON snapshot of the state before and after mutation.
- **Application Settings**:
  - Configuration of default hostel accommodation fee (defaults to ₹2,600).
  - Default meal rate baseline for per-meal billing.
  - Academic calendar billing cycle start dates (e.g., 1st of month vs 5th of month).

---

## 5. Non-Functional Requirements & Design Principles

1. **Precision & Currency Formatting**:
   - Currency is stored as precise numeric values.
   - Display utility function `formatINR(amount)` formats numbers using the Indian numbering system:
     `₹2,600`, `₹25,400`, `₹1,85,500`.
2. **Security & Data Sanitization**:
   - Zero trust input architecture using **Zod** schema validation on both frontend and backend.
   - Passwords hashed using **Argon2id**.
   - Rate limiting on authentication routes (preventing brute-force attacks).
   - Cross-Origin Resource Sharing (CORS) strictly whitelisted to the client origin.
   - HTTP security headers via **Helmet**.
3. **Resilience & Maintainability**:
   - Full TypeScript end-to-end with shared type definitions.
   - Centralized error-handling middleware preventing stack trace leakage.
   - Service-oriented backend separating business rules from HTTP controllers.

---

## 6. Future Scope (Explicitly Excluded from MVP)

To maintain focus and adhere strictly to project boundaries, the following features are **explicitly out of scope** for this release:
- ❌ Smart budget notifications or SMS/push alerts.
- ❌ OCR camera receipt scanning.
- ❌ Multi-currency support (EUR, USD, etc. — strictly INR only).
- ❌ Machine learning or AI predictive spending forecasts.
- ❌ Real-time payment gateway integrations (Razorpay, Stripe, UPI deep linking).
- ❌ Multi-tenant university campus hostel enterprise management.
