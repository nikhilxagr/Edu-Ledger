import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { MealRecord } from '../models/MealRecord.js';
import { OutsideExpense } from '../models/OutsideExpense.js';
import { MonthlyBudget } from '../models/MonthlyBudget.js';
import { PublishedReport } from '../models/PublishedReport.js';
import { User } from '../models/User.js';
import { AuditLog } from '../models/AuditLog.js';
import { generateAuthToken } from '../services/auth.service.js';
import { env } from '../config/env.js';

describe('Phase 5: Financial Analytics, 9 KPIs, and Calculation Engine', () => {
  const superAdminId = new mongoose.Types.ObjectId();
  const studentId = new mongoose.Types.ObjectId();

  const superAdminToken = generateAuthToken({
    userId: superAdminId.toString(),
    email: 'admin@studenttracker.local',
    role: 'super_admin',
  });

  const studentToken = generateAuthToken({
    userId: studentId.toString(),
    email: 'student@college.edu',
    role: 'public_user',
  });

  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(User, 'findById').mockImplementation(async (id: any) => {
      if (id.toString() === superAdminId.toString()) {
        return {
          _id: superAdminId,
          email: 'admin@studenttracker.local',
          role: 'super_admin',
          status: 'active',
        } as any;
      }
      if (id.toString() === studentId.toString()) {
        return {
          _id: studentId,
          email: 'student@college.edu',
          role: 'public_user',
          status: 'active',
        } as any;
      }
      return null;
    });
  });

  describe('1. Access Control on Administrative Analytics', () => {
    it('rejects public visitor with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/admin/analytics/dashboard?period=2026-10');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects registered student with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/admin/analytics/dashboard?period=2026-10')
        .set('Cookie', [`${env.COOKIE_NAME}=${studentToken}`]);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('2. Comprehensive 9 KPI Financial Calculations', () => {
    it('accurately computes all 9 KPIs, anti-duplication rules, and payment ledger', async () => {
      // Mock Hostel Fee (₹2,600 baseline = 260000 paise, paid)
      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        amountPaise: 260000,
        status: 'paid',
        paidDate: new Date('2026-10-05'),
        receiptReference: 'REC-OCT-01',
      } as any);

      // Mock Fixed Mess Billing (₹3,200 fixed = 320000 paise)
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        billingMode: 'fixed',
        fixedFeePaise: 320000,
        fixedPaymentStatus: 'paid',
      } as any);

      // Mock meals in fixed mode: isChargeable is false, costPaise is 0 (anti-duplication)
      vi.spyOn(MealRecord, 'find').mockResolvedValue([
        {
          _id: new mongoose.Types.ObjectId(),
          billingPeriod: '2026-10',
          date: '2026-10-02',
          mealType: 'lunch',
          ratePaise: 5000,
          attended: true,
          costPaise: 0,
          isChargeable: false,
        },
      ] as any);

      // Mock Outside Expenses (Total ₹1,200 = 120000 paise)
      vi.spyOn(OutsideExpense, 'find').mockImplementation(async (query: any) => {
        if (query.billingPeriod === '2026-10') {
          return [
            {
              _id: new mongoose.Types.ObjectId(),
              billingPeriod: '2026-10',
              title: 'Zomato Biryani',
              category: 'online_order',
              amountPaise: 80000,
              date: '2026-10-15',
              paymentMethod: 'upi',
            },
            {
              _id: new mongoose.Types.ObjectId(),
              billingPeriod: '2026-10',
              title: 'Canteen Chai',
              category: 'street_food',
              amountPaise: 40000,
              date: '2026-10-16',
              paymentMethod: 'upi',
            },
          ] as any;
        }
        // Previous month (2026-09) for MoM comparison
        if (query.billingPeriod === '2026-09') {
          return [
            {
              _id: new mongoose.Types.ObjectId(),
              billingPeriod: '2026-09',
              title: 'Past Delivery',
              category: 'online_order',
              amountPaise: 100000,
              date: '2026-09-15',
              paymentMethod: 'upi',
            },
          ] as any;
        }
        return [];
      });

      // Mock Monthly Budget (₹8,000 = 800000 paise)
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        totalBudgetPaise: 800000,
        categoryBudgetsPaise: {
          hostelAccommodationPaise: 260000,
          hostelMessPaise: 350000,
          onlineOrderPaise: 100000,
        },
      } as any);

      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: true,
        publishedAt: new Date('2026-10-18'),
      } as any);

      const res = await request(app)
        .get('/api/admin/analytics/dashboard?period=2026-10')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const { kpis, paymentLedger, charts, insights } = res.body.data;

      // KPI 1: Hostel Accommodation Charges
      expect(kpis.hostelAccommodationChargesPaise).toBe(260000); // ₹2,600

      // KPI 2: Mess Expenditure (Fixed fee counted once; meals contribute ₹0)
      expect(kpis.messExpenditurePaise).toBe(320000); // ₹3,200

      // KPI 3: Outside Spending
      expect(kpis.outsideSpendingPaise).toBe(120000); // ₹1,200 (80000 + 40000)

      // KPI 4: Total Recognized Expenditure = 260000 + 320000 + 120000 = 700000 (₹7,000)
      expect(kpis.totalRecognizedExpenditurePaise).toBe(700000);

      // KPI 5: Monthly Budget
      expect(kpis.monthlyBudgetPaise).toBe(800000); // ₹8,000

      // KPI 6: Remaining Budget = 800000 - 700000 = 100000 (₹1,000)
      expect(kpis.remainingBudgetPaise).toBe(100000);

      // KPI 7: Budget Utilization = 700000 / 800000 = 87.5%
      expect(kpis.budgetUtilizationPct).toBe(87.5);
      expect(kpis.isOverBudget).toBe(false);

      // KPI 8: Average Daily Spending
      expect(kpis.averageDailySpending.amountPaise).toBeGreaterThan(0);
      expect(kpis.averageDailySpending.explanation).toContain('Total recognized expenditure');

      // KPI 9: Highest Spending Day (Day 1 due to ₹2,600 room fee + ₹3,200 fixed mess fee)
      expect(kpis.highestSpendingDay).not.toBeNull();
      expect(kpis.highestSpendingDay.date).toBe('2026-10-01');
      expect(kpis.highestSpendingDay.amountPaise).toBe(580000); // 260000 + 320000

      // Payment Ledger & Zero Double-Counting Verification
      expect(paymentLedger.totalChargedPaise).toBe(700000);
      expect(paymentLedger.totalPaidPaise).toBe(700000); // All settled
      expect(paymentLedger.totalOutstandingPaise).toBe(0);

      // MoM Comparison (2026-09 previous data present)
      expect(charts.momComparison.hasPreviousData).toBe(true);

      // Deterministic Insights generated
      expect(insights.length).toBeGreaterThan(0);
    });

    it('gracefully handles missing budget without division-by-zero errors', async () => {
      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([] as any);
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue(null as any); // Zero/Missing budget
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(null as any);

      const res = await request(app)
        .get('/api/admin/analytics/dashboard?period=2026-11')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      const { kpis } = res.body.data;

      // Fallback baseline ₹2,600 applied for accommodation
      expect(kpis.hostelAccommodationChargesPaise).toBe(260000);
      expect(kpis.messExpenditurePaise).toBe(0);
      expect(kpis.outsideSpendingPaise).toBe(0);
      expect(kpis.totalRecognizedExpenditurePaise).toBe(260000);

      // Budget is 0: Remaining budget is null and utilization is 0, avoiding Infinity or NaN
      expect(kpis.monthlyBudgetPaise).toBe(0);
      expect(kpis.remainingBudgetPaise).toBeNull();
      expect(kpis.budgetUtilizationPct).toBe(0);
      expect(kpis.isOverBudget).toBe(false);
    });

    it('honestly displays unavailable state when previous-month comparison data is missing', async () => {
      vi.spyOn(HostelFeeRecord, 'findOne').mockImplementation(async (q: any) => {
        if (q.billingPeriod === '2026-05') return { amountPaise: 260000, status: 'pending' } as any;
        return null; // 2026-04 has no data
      });
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([] as any);
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(null as any);

      const res = await request(app)
        .get('/api/admin/analytics/dashboard?period=2026-05')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`]);

      expect(res.status).toBe(200);
      const { charts } = res.body.data;

      expect(charts.momComparison.previousPeriod).toBe('2026-04');
      expect(charts.momComparison.hasPreviousData).toBe(false);
      expect(charts.momComparison.percentageChange).toBeNull();
      expect(charts.momComparison.absoluteChangePaise).toBe(0);
    });
  });

  describe('3. Publication Toggle Workflow', () => {
    it('publishes and unpublishes monthly report cycle with audit trail', async () => {
      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue(null as any);
      vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([] as any);
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue(null as any);

      const existingReport = {
        billingPeriod: '2026-10',
        isPublished: false,
        version: 1,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(existingReport as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/analytics/publish/2026-10')
        .set('Cookie', [`${env.COOKIE_NAME}=${superAdminToken}`])
        .send({ publish: true });

      expect(res.status).toBe(200);
      expect(existingReport.isPublished).toBe(true);
      expect(existingReport.save).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PUBLISH',
          entityType: 'billing_period',
        })
      );
    });
  });
});
