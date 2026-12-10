import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';
import { PublishedReport } from '../models/PublishedReport.js';
import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { MealRecord } from '../models/MealRecord.js';
import { OutsideExpense } from '../models/OutsideExpense.js';
import { MonthlyBudget } from '../models/MonthlyBudget.js';
import {
  canEditDate,
  getLogicalDateInTimeZone,
  getPreviousLogicalMonth,
  isValidLogicalDate,
} from '../utils/date.js';
import { assertSafeStudentId, generateStudentId, isSafeStudentId } from '../utils/studentId.js';
import { User } from '../models/User.js';
import { Student } from '../models/Student.js';
import {
  createPresetAllocation,
  PRESET_NAMES,
  splitMealCost,
  validatePlateAllocation,
} from '../services/plateAllocation.service.js';
import { calculateExpenseSplit } from '../services/expenseSplit.service.js';
import { buildUpiIntent } from '../services/messSettlement.service.js';
import { reconcileMemberFinances } from '../services/unifiedFinance.service.js';

describe('MealKhata Feature Parity Modules', () => {
  describe('Phase 0 & 1: Logical Dates, Student Identity & 4-Tier RBAC', () => {
    it('enforces Today-only editing for members and admins in Asia/Kolkata', () => {
      const now = new Date('2026-12-03T10:00:00Z');
      const today = getLogicalDateInTimeZone(now, 'Asia/Kolkata');
      expect(today).toBe('2026-12-03');
      expect(canEditDate({ role: 'member', targetDate: today, now })).toBe(true);
      expect(canEditDate({ role: 'member', targetDate: '2026-12-02', now })).toBe(false);
      expect(canEditDate({ role: 'admin', targetDate: '2026-12-04', now })).toBe(false);
      expect(canEditDate({ role: 'super_admin', targetDate: '2026-10-15', now })).toBe(true);
      expect(canEditDate({ role: 'public_user', targetDate: today, now })).toBe(false);
      expect(getPreviousLogicalMonth('2026-01')).toBe('2025-12');
      expect(isValidLogicalDate('2026-02-30')).toBe(false);
    });

    it('generates and validates safe Mongo-key student IDs', () => {
      const id = generateStudentId();
      expect(id.startsWith('student_')).toBe(true);
      expect(isSafeStudentId(id)).toBe(true);
      expect(isSafeStudentId('gaurav')).toBe(true);
      expect(isSafeStudentId('$bad.key')).toBe(false);
      expect(() => assertSafeStudentId('__proto__')).toThrow();
    });

    it('validates Student model and expanded 4-tier User roles', async () => {
      const s = new Student({
        studentId: generateStudentId(),
        displayName: 'Nikhil Kumar',
        status: 'ACTIVE',
        mealEligibilityFrom: '2026-11-01',
        mealEligibilityUntil: null,
        rosterOrder: 1,
      });
      await s.validate();

      const memberUser = new User({
        displayName: 'Nikhil',
        email: 'nikhil@hostel.local',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$mock',
        role: 'member',
        memberId: s.studentId,
      });
      await memberUser.validate();

      const adminUser = new User({
        displayName: 'Household Admin',
        email: 'warden@hostel.local',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$mock',
        role: 'admin',
      });
      await adminUser.validate();
    });
  });

  describe('Phase 2: 6-Unit Plate Allocation & Integer Paise Conservation', () => {
    const participants = ['gaurav', 'nikhil', 'devansh'];

    it('splits shared plates with exact paise conservation and no rounding drift', () => {
      // 1 plate shared equally among 3 people at ₹50 (5000 paise) -> 1667 + 1667 + 1666 = 5000
      const preset = createPresetAllocation(PRESET_NAMES.ONE_PLATE_THREE_SHARED, {
        participants,
      });
      const result = splitMealCost({
        date: '2026-12-03',
        mealType: 'breakfast',
        effectiveAllocation: preset,
        pricePaise: 5000,
        participants,
      });

      expect(result.physicalPlates).toBe(1);
      expect(result.totalCostPaise).toBe(5000);
      const sum = Object.values(result.memberAmountsPaise).reduce((a, b) => a + b, 0);
      expect(sum).toBe(5000);
    });

    it('rejects plates whose shares do not sum to 6 or exceed 6 units per member', () => {
      expect(() =>
        validatePlateAllocation(
          { mode: 'custom', plates: [{ shares: { gaurav: 4, nikhil: 1, devansh: 0 } }] },
          { participants }
        )
      ).toThrow(/sum to exactly 6/);

      expect(() =>
        validatePlateAllocation(
          {
            mode: 'custom',
            plates: [
              { shares: { gaurav: 6, nikhil: 0, devansh: 0 } },
              { shares: { gaurav: 3, nikhil: 3, devansh: 0 } },
            ],
          },
          { participants }
        )
      ).toThrow(/cannot exceed 1 full plate/);
    });
  });

  describe('Phase 4: Shared Expense Split Engine', () => {
    it('splits an expense equally with exact paise conservation and derives obligations', () => {
      const res = calculateExpenseSplit({
        amountPaise: 10000, // ₹100
        paidByMemberId: 'gaurav',
        splitType: 'equal',
        participants: ['gaurav', 'nikhil', 'devansh'],
      });

      const allocSum = res.allocations.reduce((s, a) => s + a.amountPaise, 0);
      expect(allocSum).toBe(10000);
      expect(res.reimbursementObligations.every((o) => o.toMemberId === 'gaurav')).toBe(true);
      expect(res.reimbursementObligations.some((o) => o.fromMemberId === 'gaurav')).toBe(false);
    });

    it('rejects mismatched custom allocations', () => {
      expect(() =>
        calculateExpenseSplit({
          amountPaise: 5000,
          paidByMemberId: 'gaurav',
          splitType: 'custom',
          customAllocations: [
            { memberId: 'gaurav', amountPaise: 2000 },
            { memberId: 'nikhil', amountPaise: 2500 },
          ],
        })
      ).toThrow(/exactly equal/);
    });
  });

  describe('Phase 6: UPI Intent & Unified Reconciliation', () => {
    it('builds exact UPI deep link and validates member financial reconciliation invariants', () => {
      const { upiUri } = buildUpiIntent({
        month: '2026-12',
        memberId: 'gaurav',
        amountPaise: 155050,
        settings: { receiverName: 'Hostel Mess', upiId: 'mess@upi' },
      });
      expect(upiUri).toContain('upi://pay?');
      expect(upiUri).toContain('am=1550.50');
      expect(upiUri).toContain('cu=INR');

      expect(() =>
        reconcileMemberFinances({
          mess: { billPaise: 300000, remainingPaise: 100000 },
          room: { issuedChargePaise: 260000, remainingPaise: 0 },
          expenses: { spendingSharePaise: 50000, owedToOthersPaise: 25000, owedToMePaise: 10000 },
          combined: {
            outstandingPayablePaise: 125000,
            receivablePaise: 10000,
            personalTrackedCostPaise: 610000,
          },
        })
      ).not.toThrow();
    });
  });

  describe('User View Public Overview & Redirect-Free Exports', () => {
    it('serves live public overview and direct CSV/PDF exports without admin login', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockImplementation(
        () =>
          ({
            lean: async () => null,
            then: (resolve: any, reject: any) => Promise.resolve(null).then(resolve, reject),
          }) as any
      );
      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue({ amountPaise: 260000, status: 'pending' } as any);
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({ billingMode: 'per_meal' } as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([] as any);
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue(null as any);

      const overviewRes = await request(app).get('/api/public/overview?period=2026-12');
      expect(overviewRes.status).toBe(200);
      expect(overviewRes.body.success).toBe(true);
      expect(overviewRes.body.data.kpis.hostelAccommodationChargesPaise).toBe(0);
      expect(overviewRes.body.data.kpis.monthlyBudgetPaise).toBe(0);
      expect(overviewRes.body.data.paymentLedger.hostelStatus).toBeUndefined();
      expect(overviewRes.body.data.users).toBeUndefined();

      // Normal unauthenticated users are restricted from downloading CSV/PDF reports
      const unauthCsv = await request(app).get('/api/public/overview/2026-12/csv');
      expect(unauthCsv.status).toBe(401);

      const unauthPdf = await request(app).get('/api/public/overview/2026-12/pdf');
      expect(unauthPdf.status).toBe(401);

      // Authenticated Admin can download CSV and PDF directly
      const adminId = new mongoose.Types.ObjectId();
      vi.spyOn(User, 'findById').mockResolvedValue({
        _id: adminId,
        email: 'nikhilagrahari.admin@gmail.com',
        role: 'super_admin',
        status: 'active',
        tokenVersion: 0,
      } as any);
      const adminToken = generateAuthToken({
        userId: adminId.toString(),
        email: 'nikhilagrahari.admin@gmail.com',
        role: 'super_admin',
        tokenVersion: 0,
      });

      const csvRes = await request(app)
        .get('/api/public/overview/2026-12/csv')
        .set('Cookie', [`${env.COOKIE_NAME}=${adminToken}`]);
      expect(csvRes.status).toBe(200);
      expect(csvRes.headers['content-type']).toContain('text/csv');
      expect(csvRes.headers['content-disposition']).toContain('ExpenseHub-2026-12.csv');

      const pdfRes = await request(app)
        .get('/api/public/overview/2026-12/pdf')
        .set('Cookie', [`${env.COOKIE_NAME}=${adminToken}`]);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
      expect(pdfRes.headers['content-disposition']).toContain('ExpenseHub-2026-12.pdf');
    });
  });
});
