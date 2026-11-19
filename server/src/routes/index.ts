import { Router } from 'express';
import { healthRoutes } from './health.routes.js';
import { authRoutes } from './auth.routes.js';
import { adminRoutes } from './admin/index.js';
import { publicRoutes } from './public.routes.js';
import { studentRoutes } from './student.routes.js';
import { systemSettingsRoutes } from './systemSettings.routes.js';
import { mealDayRoutes } from './mealDay.routes.js';
import { roomRegistryRoutes } from './roomRegistry.routes.js';
import { sharedExpenseRoutes } from './sharedExpense.routes.js';
import { stayRoutes } from './stay.routes.js';
import {
  messPaymentRoutes,
  settlementRoutes,
  unifiedFinanceRoutes,
} from './financeSettlement.routes.js';
import { reminderSettingsRoutes, pushRoutes } from './reminderPush.routes.js';

const router = Router();

// Health & Readiness Endpoints (/api/health, /api/health/ready)
router.use('/health', healthRoutes);

// Authentication & Identity Endpoints (/api/auth/*)
router.use('/auth', authRoutes);

// Public Reporting & Dashboard Endpoints (/api/public/*)
router.use('/public', publicRoutes);

// Dynamic Student Registry & Roster Endpoints (/api/students/*)
router.use('/students', studentRoutes);

// Multi-Student Meal Days, 6-Unit Plate Allocation & Calendar (/api/meal-days/*)
router.use('/meal-days', mealDayRoutes);

// Room Registry, Individual Fee Plans, Charges & Room Payments (/api/room-fees/*)
router.use('/room-fees', roomRegistryRoutes);

// Shared Expenses, Split Engine & Reimbursements (/api/expenses/*)
router.use('/expenses', sharedExpenseRoutes);

// Hostel Stay Lifecycle, Security Deposits & Clearances (/api/stays/*)
router.use('/stays', stayRoutes);

// Mess Payments, Settlements & Triple-Ledger Unified Finance
router.use('/payments', messPaymentRoutes);
router.use('/settlements', settlementRoutes);
router.use('/finance', unifiedFinanceRoutes);

// System Financial Boundary, Reminders & Web Push
router.use('/settings/system', systemSettingsRoutes);
router.use('/settings/reminders', reminderSettingsRoutes);
router.use('/push', pushRoutes);

// Protected Super Admin Financial Management Endpoints (/api/admin/*)
router.use('/admin', adminRoutes);

// Root API v1 Gateway Metadata
router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      message: 'Student Spend Tracker Backend API v1',
      version: '1.0.0',
      status: 'operational',
      endpoints: {
        health: '/api/health',
        readiness: '/api/health/ready',
        auth: '/api/auth',
        public: {
          dashboard: '/api/public/dashboard',
        },
        admin: {
          hostelFees: '/api/admin/hostel-fees',
          mess: '/api/admin/mess',
          outsideExpenses: '/api/admin/outside-expenses',
          budgets: '/api/admin/budgets',
          analytics: '/api/admin/analytics/dashboard',
        },
      },
    },
  });
});

export const apiRoutes = router;

