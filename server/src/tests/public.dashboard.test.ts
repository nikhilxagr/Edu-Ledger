import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { app } from '../app.js';
import { PublishedReport } from '../models/PublishedReport.js';
import { HostelFeeRecord } from '../models/HostelFeeRecord.js';
import { MessBillingPeriod } from '../models/MessBillingPeriod.js';
import { MealRecord } from '../models/MealRecord.js';
import { OutsideExpense } from '../models/OutsideExpense.js';
import { MonthlyBudget } from '../models/MonthlyBudget.js';

describe('Phase 5: Public Dashboard & Privacy Enforcement', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('1. Unpublished Period Privacy Barrier', () => {
    it('returns draft notice and withholds unpublished financial data from public visitors', async () => {
      // Mock period as NOT published
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue(null as any);

      const res = await request(app).get('/api/public/dashboard?period=2026-11');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPublished).toBe(false);
      expect(res.body.data.billingPeriod).toBe('2026-11');
      expect(res.body.data.kpis).toBeUndefined(); // Zero unpublished KPI data exposed
      expect(res.body.data.charts).toBeUndefined();
    });
  });

  describe('2. Published Period Aggregate Projection', () => {
    it('serves sanitized, aggregated metrics for published periods without leaking private information', async () => {
      // Mock period as published
      vi.spyOn(PublishedReport, 'findOne').mockResolvedValue({
        _id: new mongoose.Types.ObjectId(),
        billingPeriod: '2026-10',
        isPublished: true,
        publishedAt: new Date('2026-10-15T18:00:00.000Z'),
      } as any);

      vi.spyOn(HostelFeeRecord, 'findOne').mockResolvedValue({
        amountPaise: 260000,
        status: 'paid',
      } as any);

      vi.spyOn(MessBillingPeriod, 'findOne').mockResolvedValue({
        billingMode: 'fixed',
        fixedFeePaise: 300000,
        fixedPaymentStatus: 'paid',
      } as any);

      vi.spyOn(MealRecord, 'find').mockResolvedValue([] as any);
      vi.spyOn(OutsideExpense, 'find').mockResolvedValue([] as any);
      vi.spyOn(MonthlyBudget, 'findOne').mockResolvedValue({
        totalBudgetPaise: 800000,
      } as any);

      const res = await request(app).get('/api/public/dashboard?period=2026-10');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPublished).toBe(true);
      expect(res.body.data.billingPeriod).toBe('2026-10');
      expect(res.body.data.kpis.hostelAccommodationChargesPaise).toBe(260000);
      expect(res.body.data.kpis.messExpenditurePaise).toBe(300000);
      expect(res.body.data.kpis.totalRecognizedExpenditurePaise).toBe(560000);

      // Verify zero private user information is included in public responses
      expect(res.body.data.user).toBeUndefined();
      expect(res.body.data.users).toBeUndefined();
      expect(res.body.data.auditLogs).toBeUndefined();
      expect(res.body.data.receiptReference).toBeUndefined();
    });
  });
});
