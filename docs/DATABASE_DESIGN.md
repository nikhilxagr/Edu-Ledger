# Database Design & Schemas: Student Spend Tracker

## 1. Database Overview & Technology Selection

- **Database Engine**: MongoDB Atlas (MongoDB Server v7.0+)
- **Object Data Modeling (ODM)**: Mongoose v8+ with strict TypeScript typing
- **Connection Protocol**: TLS 1.3 encrypted SRV connection (`mongodb+srv://...`)
- **Design Pattern**: Document Store with strict schema validation, compound indexes for accelerated query performance, and embedded snapshots to guarantee financial auditability and historical immutability.

---

## 2. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USER ||--o{ OUTSIDE_EXPENSE : "records"
    USER ||--o{ AUDIT_LOG : "triggers"
    USER ||--o{ BUDGET : "creates"
    USER ||--o{ MONTHLY_BILLING_PERIOD : "publishes"

    MONTHLY_BILLING_PERIOD ||--o{ MESS_DAILY_LOG : "aggregates per-meal logs"
    MONTHLY_BILLING_PERIOD ||--o{ OUTSIDE_EXPENSE : "aggregates outside spending"
    MONTHLY_BILLING_PERIOD ||--|| BUDGET : "compared against"
    MONTHLY_BILLING_PERIOD }|--|| HOSTEL_FEE_SCHEDULE : "snapshots rate from"

    USER {
        ObjectId _id PK
        string email UK
        string passwordHash
        string fullName
        string role "super_admin | public_user"
        string status "active | suspended"
        date lastLoginAt
        date createdAt
        date updatedAt
    }

    HOSTEL_FEE_RECORD {
        ObjectId _id PK
        string billingPeriod UK "YYYY-MM"
        number amountPaise "Default 260000 (₹2,600.00)"
        date dueDate
        string status "pending | paid | waived"
        date paidDate
        string receiptReference
        string remarks
        boolean isOverridden
        date createdAt
        date updatedAt
    }

    MESS_BILLING_PERIOD {
        ObjectId _id PK
        string billingPeriod UK "YYYY-MM"
        string billingMode "fixed | per_meal"
        number fixedFeePaise "Required if billingMode is fixed"
        string fixedPaymentStatus "pending | paid | waived"
        number totalCalculatedMessExpensePaise
        string status "active | closed"
        object ratesPaise "breakfast, lunch, snacks, dinner"
        string remarks
        date createdAt
        date updatedAt
    }

    MEAL_RECORD {
        ObjectId _id PK
        string billingPeriod "YYYY-MM"
        string date "YYYY-MM-DD"
        string mealType "breakfast | lunch | snacks | dinner"
        number ratePaise
        boolean attended
        number costPaise "0 if not attended or fixed mode"
        boolean isChargeable "false if billingMode is fixed"
        string notes
        date createdAt
        date updatedAt
    }

    OUTSIDE_EXPENSE {
        ObjectId _id PK
        string title
        number amountPaise "Positive integer paise"
        string category "restaurants | street_food | online_order | snacks | groceries | beverages | other"
        string date "YYYY-MM-DD"
        string billingPeriod "YYYY-MM"
        string paymentMethod "cash | upi | debit_card | credit_card | net_banking"
        string notes
        string receiptReference
        ObjectId createdBy FK
        date createdAt
        date updatedAt
    }

    BUDGET {
        ObjectId _id PK
        string billingPeriod UK "YYYY-MM"
        number totalBudget
        object categoryBudgets "accommodation, mess, outside categories"
        string notes
        ObjectId createdBy FK
        date createdAt
        date updatedAt
    }

    AUDIT_LOG {
        ObjectId _id PK
        string action "CREATE | UPDATE | DELETE | PUBLISH | UNPUBLISH | LOGIN"
        string entityType "hostel_fee | mess_log | outside_expense | budget | billing_period | user | setting"
        string entityId
        ObjectId performedBy FK
        string ipAddress
        string userAgent
        object previousState
        object newState
        date timestamp
    }

    APP_SETTING {
        ObjectId _id PK
        string key UK
        any value
        string description
        ObjectId updatedBy FK
        date updatedAt
    }
```

---

## 3. Schema Definitions & Field Specifications

### 3.1 Collection: `users`
Stores user identities. Super Admins are seeded or promoted internally; public registrations create strictly read-only `public_user` records.

```typescript
interface IUser {
  _id: mongoose.Types.ObjectId;
  email: string; // Unique, lowercase, indexed
  passwordHash: string; // Argon2id hash string
  fullName: string;
  role: 'super_admin' | 'public_user'; // Enforces RBAC
  status: 'active' | 'suspended';
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```
**Indexes**:
- `{ email: 1 }` (Unique)
- `{ role: 1, status: 1 }`

---

### 3.2 Collection: `hostelFeeSchedules`
Maintains default baseline accommodation rates over time. Initialized with **₹2,600/month**.

```typescript
interface IHostelFeeSchedule {
  _id: mongoose.Types.ObjectId;
  billingPeriod: string; // "YYYY-MM"
  monthlyRate: number; // Baseline rate, e.g., 2600
  effectiveFrom: Date;
  effectiveTo?: Date;
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
```
**Indexes**:
- `{ billingPeriod: 1 }` (Unique)
- `{ effectiveFrom: -1 }`

---

### 3.3 Collection: `monthlyBillingPeriods`
The central ledger entity for each calendar month. Stores calculated aggregates, publication flags, and immutable rate snapshots.

```typescript
interface IMonthlyBillingPeriod {
  _id: mongoose.Types.ObjectId;
  billingPeriod: string; // "YYYY-MM" (e.g., "2026-10") - Unique
  
  // Accommodation Fee Snapshot (Preserved historically at ₹2,600 unless customized)
  hostelFeeSnapshot: {
    rate: number; // Default: 2600
    paymentStatus: 'paid' | 'pending' | 'waived';
    paidDate?: Date;
    receiptNumber?: string;
    remarks?: string;
  };

  // Mess Billing Mode: Mutually exclusive per period
  messBillingMode: 'fixed' | 'per_meal';

  // Populated when messBillingMode === 'fixed'
  fixedMessFee?: {
    amount: number;
    paymentStatus: 'paid' | 'pending' | 'waived';
    paidDate?: Date;
    remarks?: string;
  };

  // Calculated Aggregates (Updated atomically upon child mutations)
  totalHostelExpense: number; // hostelFeeSnapshot.rate (if paid/active)
  totalMessExpense: number;   // fixedMessFee.amount OR sum of attended messDailyLogs
  totalOutsideExpense: number;// sum of all outsideExpenses for this period
  totalExpense: number;       // totalHostelExpense + totalMessExpense + totalOutsideExpense

  // Publication Workflow
  isPublished: boolean;       // Default: false (Draft)
  publishedAt?: Date;
  publishedBy?: mongoose.Types.ObjectId;

  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
```
**Indexes**:
- `{ billingPeriod: 1 }` (Unique)
- `{ isPublished: 1, billingPeriod: -1 }` (Optimizes public queries)

---

### 3.4 Collection: `messDailyLogs`
Records daily dining hall attendance and cost when the period is configured for **per-meal billing**.

```typescript
interface IMessDailyLog {
  _id: mongoose.Types.ObjectId;
  billingPeriod: string; // "YYYY-MM"
  date: string;          // "YYYY-MM-DD"
  mealType: 'breakfast' | 'lunch' | 'snacks' | 'dinner';
  rate: number;          // Unit price in INR at the time of consumption
  attended: boolean;     // Whether meal was consumed
  cost: number;          // rate * (attended ? 1 : 0)
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
```
**Indexes**:
- `{ billingPeriod: 1, date: 1, mealType: 1 }` (Unique compound index to prevent duplicate meal logs on the same date)
- `{ billingPeriod: 1, attended: 1 }`

---

### 3.5 Collection: `outsideExpenses`
Captures student spending outside the hostel and mess facilities.

```typescript
interface IOutsideExpense {
  _id: mongoose.Types.ObjectId;
  title: string;
  amount: number; // Stored in INR with up to 2 decimal places
  category: 
    | 'restaurants'
    | 'street_food'
    | 'online_order'
    | 'snacks'
    | 'groceries'
    | 'beverages'
    | 'other';
  date: Date;
  billingPeriod: string; // "YYYY-MM"
  paymentMethod: 'cash' | 'upi' | 'debit_card' | 'credit_card' | 'net_banking';
  notes?: string;
  receiptUrl?: string; // Sanitized file key / URL
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
```
**Indexes**:
- `{ billingPeriod: 1, date: -1, category: 1 }`
- `{ date: -1 }`
- `{ category: 1 }`

---

### 3.6 Collection: `budgets`
Tracks overall and category-specific financial limits for each billing period.

```typescript
interface IBudget {
  _id: mongoose.Types.ObjectId;
  billingPeriod: string; // "YYYY-MM" - Unique
  totalBudget: number;   // Total monthly target in INR
  categoryBudgets: {
    hostelAccommodation?: number; // e.g., 2600
    hostelMess?: number;
    restaurants?: number;
    street_food?: number;
    online_order?: number;
    snacks?: number;
    groceries?: number;
    beverages?: number;
    other?: number;
  };
  notes?: string;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}
```
**Indexes**:
- `{ billingPeriod: 1 }` (Unique)

---

### 3.7 Collection: `auditLogs`
Immutable record of all administrative operations, mutations, and status changes.

```typescript
interface IAuditLog {
  _id: mongoose.Types.ObjectId;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'PUBLISH' | 'UNPUBLISH' | 'LOGIN' | 'SETTINGS_CHANGE';
  entityType: 'hostel_fee' | 'mess_log' | 'outside_expense' | 'budget' | 'billing_period' | 'user' | 'setting';
  entityId: string;
  performedBy: mongoose.Types.ObjectId; // User Ref
  ipAddress: string;
  userAgent: string;
  previousState?: Record<string, unknown>; // Snapshot before edit
  newState?: Record<string, unknown>;      // Snapshot after edit
  timestamp: Date;
}
```
**Indexes**:
- `{ timestamp: -1 }`
- `{ entityType: 1, entityId: 1, timestamp: -1 }`
- `{ performedBy: 1, timestamp: -1 }`

---

### 3.8 Collection: `appSettings`
Stores application-wide configuration defaults.

```typescript
interface IAppSetting {
  _id: mongoose.Types.ObjectId;
  key: string; // Unique key, e.g., "DEFAULT_HOSTEL_FEE"
  value: any;  // e.g., 2600
  description?: string;
  updatedBy: mongoose.Types.ObjectId;
  updatedAt: Date;
}
```
**Indexes**:
- `{ key: 1 }` (Unique)

---

## 4. Financial Integrity & Business Rules

### Rule 1: The ₹2,600 Default Hostel Fee & Historical Immutability
1. When a new `MonthlyBillingPeriod` is instantiated (e.g., `2026-10`), its `hostelFeeSnapshot.rate` is automatically populated from `appSettings.DEFAULT_HOSTEL_FEE` (₹2,600).
2. If the Super Admin later updates the default fee to ₹2,800 in settings or via `hostelFeeSchedules`, existing records for `2026-10` remain locked at ₹2,600.
3. Retroactive updates to historical periods require an explicit, audited override command on that specific period.

### Rule 2: Strict Separation of Accommodation vs Food Charges
- Under no circumstances can a hostel room fee be classified as a mess expense, or vice versa.
- All database aggregations maintain `totalHostelExpense` and `totalMessExpense` as completely independent fields.
- Reports and charts display these as two distinct cost centers.

### Rule 3: Mutual Exclusivity of Mess Billing Modes & Anti-Duplication
1. If `monthlyBillingPeriods.messBillingMode === 'fixed'`:
   - `totalMessExpense` is derived solely from `fixedMessFee.amount`.
   - Any `messDailyLogs` created during this period are flagged as non-billable attendance and contribute ₹0.00 to financial totals.
2. If `monthlyBillingPeriods.messBillingMode === 'per_meal'`:
   - `fixedMessFee` must be null or 0.
   - `totalMessExpense = SUM(messDailyLogs.cost)` where `attended === true`.
3. Attempting to post a non-zero `fixedMessFee` while mode is `'per_meal'` triggers a validation rejection.
4. Switching modes requires an explicit admin confirmation, triggering an audit log entry and a full period recalculation.

### Rule 4: Currency Representation & Integer Paise Precision Standard
- **Integer Paise Representation**: All monetary quantities in database documents, indexes, and calculations are stored strictly as non-negative integer **PAISE** (`1 INR = 100 Paise`).
  - Baseline monthly hostel fee: ₹2,600.00 = `260000` paise.
  - Per-meal charges: ₹35.00 = `3500` paise, ₹70.00 = `7000` paise.
  - Outside expense: ₹45.50 = `4550` paise.
- **Zero Floating-Point Drift**: Floating-point numbers are strictly prohibited for financial amounts in MongoDB. This eliminates IEEE 754 precision artifacts.
- **Conversion Utilities**: Centralized in `server/src/utils/money.ts`:
  - `rupeesToPaise(rupees)`: Converts Rupee input to exact integer paise using half-up epsilon rounding.
  - `paiseToRupees(paise)`: Converts paise back to standard decimal Rupees.
  - `formatPaiseToINR(paise)`: Formats paise to `en-IN` currency strings (e.g., `₹2,600.00`).
- **Distinction Between Charges, Expenses, and Payments**:
  - A **Charge** is an assessed liability (e.g. `HostelFeeRecord` for the period).
  - An **Expense** is consumption incurred during the billing cycle.
  - A **Payment** is the settlement transaction for an assessed charge. Recording a payment MUST NEVER be treated as an additional expense to prevent double-counting.

