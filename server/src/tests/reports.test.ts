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
import { sanitizeCsvCell } from '../utils/csvGenerator.js';

describe('Phase 6: Reports, Publishing Workflow & PDF/CSV Export Engine', () => {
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

    // Default safe fallbacks to prevent Mongoose collection buffering timeouts
    vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue({
      billingPeriod: '2026-10',
      amountPaise: 260000,
      status: 'paid',
    } as any);
    vi.spyOn(HostelFeeRecord, 'distinct').mockResolvedValue(['2026-10'] as any);

    vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({
      billingPeriod: '2026-10',
      billingMode: 'fixed',
      fixedFeePaise: 320000,
      fixedPaymentStatus: 'paid',
    } as any);
    vi.spyOn(MessBillingPeriod, 'distinct').mockResolvedValue(['2026-10'] as any);

    vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);

    vi.spyOn(OutsideExpense, 'find').mockResolvedValue([] as any);
    vi.spyOn(OutsideExpense, 'distinct').mockResolvedValue(['2026-10'] as any);

    vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue({
      billingPeriod: '2026-10',
      totalBudgetPaise: 800000,
      categoryBudgetsPaise: {},
    } as any);
  });

  describe('1. Access Control & Authorization (RBAC)', () => {
    it('rejects unauthenticated visitor attempting admin report generation with 401', async () => {
      const res = await request(app)
        .post('/api/admin/reports/generate')
        .send({ billingPeriod: '2026-10' });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects registered student from administrative report operations with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/admin/reports/generate')
        .set('Cookie', [`sst_auth_token=${studentToken}`])
        .set('Origin', env.CLIENT_ORIGIN)
        .send({ billingPeriod: '2026-10' });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects malformed billing periods with 400 Bad Request', async () => {
      const res = await request(app)
        .get('/api/public/reports/2026-99')
        .set('Origin', env.CLIENT_ORIGIN);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('2. Super Admin Report Lifecycle: Draft, Publish, Unpublish & Audit Logging', () => {
    it('generates a draft report and logs an audit record', async () => {
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([
        {
          amountPaise: 120000,
          category: 'street_food',
          date: '2026-10-05',
        },
      ] as any);

      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(null);
      const saveSpy = vi.fn().mockResolvedValue(true);
      vi.spyOn(PublishedReport.prototype, 'save').mockImplementation(saveSpy);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/reports/generate')
        .set('Cookie', [`sst_auth_token=${superAdminToken}`])
        .set('Origin', env.CLIENT_ORIGIN)
        .send({ billingPeriod: '2026-10', notes: 'Initial October Draft' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(saveSpy).toHaveBeenCalled();
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CREATE',
          entityType: 'billing_period',
          entityId: '2026-10',
        })
      );
    });

    it('publishes a report, sets isPublished to true, and logs a PUBLISH audit event', async () => {
      const mockReportDoc = {
        billingPeriod: '2026-10',
        isPublished: false,
        version: 1,
        save: vi.fn().mockResolvedValue(true),
        summarySnapshot: {
          totalExpensePaise: 700000,
          hostelAccommodationFeePaise: 260000,
          totalMessExpensePaise: 320000,
          totalOutsideExpensePaise: 120000,
          totalBudgetPaise: 800000,
          remainingBudgetPaise: 100000,
          messBillingMode: 'fixed',
        },
      };

      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(mockReportDoc as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/reports/2026-10/publish')
        .set('Cookie', [`sst_auth_token=${superAdminToken}`])
        .set('Origin', env.CLIENT_ORIGIN)
        .send({ notes: 'Verified and approved' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockReportDoc.isPublished).toBe(true);
      expect(mockReportDoc.version).toBe(2);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'PUBLISH',
          entityType: 'billing_period',
          entityId: '2026-10',
        })
      );
    });

    it('unpublishes a report and creates an UNPUBLISH audit event', async () => {
      const mockReportDoc = {
        billingPeriod: '2026-10',
        isPublished: true,
        save: vi.fn().mockResolvedValue(true),
      };

      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(mockReportDoc as any);
      const auditSpy = vi.spyOn(AuditLog, 'create').mockResolvedValue({} as any);

      const res = await request(app)
        .post('/api/admin/reports/2026-10/unpublish')
        .set('Cookie', [`sst_auth_token=${superAdminToken}`])
        .set('Origin', env.CLIENT_ORIGIN);

      expect(res.status).toBe(200);
      expect(mockReportDoc.isPublished).toBe(false);
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UNPUBLISH',
          entityType: 'billing_period',
          entityId: '2026-10',
        })
      );
    });
  });

  describe('3. Public Reports Experience & Privacy Barrier', () => {
    it('returns 404 for draft (unpublished) report when requested publicly', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: false,
      } as any);

      const res = await request(app).get('/api/public/reports/2026-10');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns published aggregate report when report is published', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: true,
        version: 1,
        summarySnapshot: {
          totalExpensePaise: 700000,
          hostelAccommodationFeePaise: 260000,
          totalMessExpensePaise: 320000,
          totalOutsideExpensePaise: 120000,
          totalBudgetPaise: 800000,
          remainingBudgetPaise: 100000,
          messBillingMode: 'fixed',
        },
      } as any);

      const res = await request(app).get('/api/public/reports/2026-10');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.billingPeriod).toBe('2026-10');
      expect(res.headers['cache-control']).toContain('no-cache');
    });
  });

  describe('4. Stale-Report Detection', () => {
    it('detects when underlying records have changed after report generation', async () => {
      // Saved snapshot has 700000 paise (₹7,000.00)
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: true,
        summarySnapshot: {
          totalExpensePaise: 700000,
          hostelAccommodationFeePaise: 260000,
          totalMessExpensePaise: 320000,
          totalOutsideExpensePaise: 120000,
          totalBudgetPaise: 800000,
          remainingBudgetPaise: 100000,
          messBillingMode: 'fixed',
        },
      } as any);

      // Live calculation now returns 750000 paise (₹7,500.00) due to a newly logged outside expense
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([
        { amountPaise: 170000, category: 'street_food', date: '2026-10-10' },
      ] as any);

      const res = await request(app)
        .get('/api/admin/reports/2026-10')
        .set('Cookie', [`sst_auth_token=${superAdminToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.data.isStale).toBe(true);
    });
  });

  describe('5. PDF Export Generation & Security', () => {
    it('denies public download of unpublished PDF report with 404', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: false,
      } as any);

      const res = await request(app).get('/api/public/reports/2026-10/pdf');
      expect(res.status).toBe(404);
    });

    it('generates a valid PDF stream with proper headers for published reports', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: true,
        version: 1,
        generatedAt: new Date(),
        publishedAt: new Date(),
        summarySnapshot: {
          totalExpensePaise: 700000,
          hostelAccommodationFeePaise: 260000,
          totalMessExpensePaise: 320000,
          totalOutsideExpensePaise: 120000,
          totalBudgetPaise: 800000,
          remainingBudgetPaise: 100000,
          messBillingMode: 'fixed',
          categoryBreakdownPaise: { street_food: 120000 },
        },
        fullAnalyticsSnapshot: {
          kpis: {
            hostelAccommodationChargesPaise: 260000,
            messExpenditurePaise: 320000,
            outsideSpendingPaise: 120000,
            totalRecognizedExpenditurePaise: 700000,
            monthlyBudgetPaise: 800000,
            remainingBudgetPaise: 100000,
            budgetUtilizationPct: 87.5,
            averageDailySpending: { amountPaise: 22580 },
          },
          paymentLedger: {
            totalChargedPaise: 580000,
            totalPaidPaise: 580000,
            totalOutstandingPaise: 0,
            mess: { mode: 'fixed' },
          },
          charts: {
            outsideCategoryBreakdown: [
              { category: 'street_food', name: 'Street Food', amountPaise: 120000, percentage: 100, count: 1 },
            ],
          },
        },
      } as any);

      const res = await request(app).get('/api/public/reports/2026-10/pdf');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain('student-spend-report-2026-10.pdf');
      expect(res.body.slice(0, 4).toString()).toBe('%PDF');
    });
  });

  describe('6. CSV Export & Formula-Injection Mitigation', () => {
    it('sanitizes formula-injection characters correctly', () => {
      // Strings starting with =, +, -, @ should be prepended with single quote
      expect(sanitizeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
      expect(sanitizeCsvCell('+cmd|')).toBe("'+cmd|");
      expect(sanitizeCsvCell('@hack')).toBe("'@hack");
      // Standard numeric values should not be altered
      expect(sanitizeCsvCell(2600.5)).toBe('2600.5');
      expect(sanitizeCsvCell('Hostel Fee')).toBe('Hostel Fee');
    });

    it('generates a valid CSV download with UTF-8 BOM for published report', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: true,
        version: 1,
        generatedAt: new Date(),
        publishedAt: new Date(),
        summarySnapshot: {
          totalExpensePaise: 700000,
          hostelAccommodationFeePaise: 260000,
          totalMessExpensePaise: 320000,
          totalOutsideExpensePaise: 120000,
          totalBudgetPaise: 800000,
          remainingBudgetPaise: 100000,
          messBillingMode: 'fixed',
          categoryBreakdownPaise: { street_food: 120000 },
        },
        fullAnalyticsSnapshot: {
          kpis: {
            hostelAccommodationChargesPaise: 260000,
            messExpenditurePaise: 320000,
            outsideSpendingPaise: 120000,
            totalRecognizedExpenditurePaise: 700000,
            monthlyBudgetPaise: 800000,
            remainingBudgetPaise: 100000,
            budgetUtilizationPct: 87.5,
          },
          paymentLedger: {
            totalChargedPaise: 580000,
            totalPaidPaise: 580000,
            totalOutstandingPaise: 0,
            mess: { mode: 'fixed' },
          },
          charts: {
            outsideCategoryBreakdown: [
              { category: 'street_food', name: 'Street Food', amountPaise: 120000, percentage: 100, count: 1 },
            ],
          },
        },
      } as any);

      const res = await request(app).get('/api/public/reports/2026-10/csv');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.headers['content-disposition']).toContain('student-spend-report-2026-10.csv');
      expect(res.text).toContain('# STUDENT SPEND TRACKER');
      expect(res.text).toContain('Hostel Accommodation Charges');
      expect(res.text).toContain('2600.00');
    });

    it('denies public download of unpublished CSV report with 404', async () => {
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        billingPeriod: '2026-10',
        isPublished: false,
      } as any);

      const res = await request(app).get('/api/public/reports/2026-10/csv');
      expect(res.status).toBe(404);
    });
  });
});
