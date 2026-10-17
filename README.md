# 🎓 Student Spend Tracker

A production-grade, secure, full-stack MERN application engineered specifically for student living expenses, featuring monthly hostel accommodation fee tracking, hostel mess billing (per-meal vs fixed mode), outside food & grocery spending, budget analytics, and publication-controlled public reporting.

---

## 🚀 Key Highlights

- **Currency Native to India**: All monetary values are strictly formatted in Indian Rupees (₹ INR) using the Indian numbering system (e.g., ₹2,600, ₹1,50,000).
- **Strict Separation of Hostel Fee vs Mess Charges**: Default hostel accommodation fee is **₹2,600/month**. It is preserved historically via effective date schedules and never collides with food/mess charges.
- **Deduplication-Enforced Mess Billing**: Supports two mutually exclusive modes per billing period:
  1. *Per-Meal Billing* (Breakfast, Lunch, Evening Snacks, Dinner).
  2. *Fixed Monthly Mess Fee*.
  Prevents duplicate food expenses when fixed fee is active.
- **Three-Tier Access Control (RBAC)**:
  - **Public Visitor**: Read-only access to published public dashboards, aggregated metrics, and authorized PDF/CSV reports.
  - **Registered User**: Authenticated consumer with read-only access to published financial summaries. Public signup *never* grants admin access.
  - **Super Admin**: Separate administrative portal (`/admin/login`) with exclusive authorization to create, edit, delete financial records, configure budgets, toggle publication, and inspect audit logs.
- **Server-Side Reporting & Exports**: Publication-controlled PDF and CSV exports generated with verified server data, distinguishing accommodation from food.

---

## 🛠 Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18/19, TypeScript, Vite, Tailwind CSS, Lucide React |
| **State & Data Fetching** | TanStack Query v5, React Hook Form, Zod |
| **Visualizations** | Recharts (Responsive bar, line, and pie charts) |
| **Routing** | React Router v6+ |
| **Backend** | Node.js, Express.js, TypeScript |
| **Database** | MongoDB Atlas, Mongoose ODM |
| **Security & Auth** | Argon2id password hashing, HttpOnly secure cookies, JWT, Helmet, CORS, Rate-Limiting, Audit Logs |
| **Testing** | Vitest, React Testing Library, Supertest |
| **Deployment Targets** | Vercel (Frontend), Render (Backend), MongoDB Atlas (Database) |

---

## 📂 Repository Structure

```
student-spend-tracker/
├── .editorconfig          # Multi-editor formatting standards
├── .gitignore             # Comprehensive secret & build ignore rules
├── package.json           # Root workspace orchestrator
├── README.md              # Project overview & quick start
├── docs/                  # Architectural documentation (Phase 0 deliverables)
│   ├── PROJECT_SPEC.md       # Complete product requirements & business rules
│   ├── ARCHITECTURE.md       # System design, C4 diagrams, security topology
│   ├── DATABASE_DESIGN.md    # MongoDB schemas, Mongoose models, indexes, financial rules
│   ├── API_SPEC.md           # RESTful endpoints, Zod schemas, auth matrix, status codes
│   └── IMPLEMENTATION_PLAN.md# Phased engineering plan, testing strategy, quality gates
├── client/                # React + Vite + Tailwind CSS frontend application
└── server/                # Express + TypeScript + Mongoose backend API
```

---

## 📖 Architectural Documentation

For full architectural blueprints, refer to the documentation suite in `docs/`:

1. [docs/PROJECT_SPEC.md](docs/PROJECT_SPEC.md) — Product specifications, user stories, and module breakdowns.
2. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Trust boundaries, data flows, and security architectures.
3. [docs/DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) — Collections, indexing, ER diagrams, and financial integrity rules.
4. [docs/API_SPEC.md](docs/API_SPEC.md) — Endpoint contracts, payload validation, and RBAC matrix.
5. [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — Phase-by-phase implementation schedule and acceptance criteria.

---

## 🚦 Getting Started (Phase 1 Ready)

### Prerequisites
- Node.js >= 20.0.0
- npm >= 10.0.0
- MongoDB Atlas cluster or local MongoDB instance

### Installation & Development
```bash
# 1. Install root workspace dependencies
npm install

# 2. Run both client and server concurrently
npm run dev

# 3. Run automated tests
npm run test
```
