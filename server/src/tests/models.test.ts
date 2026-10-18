import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import {
  User,
  HostelFeeRecord,
  MessBillingPeriod,
  MealRecord,
  OutsideExpense,
  MonthlyBudget,
  PublishedReport,
  AuditLog,
} from '../models/index.js';

describe('Mongoose Models Schema Validation & Constraints', () => {
  describe('User Model', () => {
    it('validates a correct user object', async () => {
      const user = new User({
        displayName: 'Test Admin',
        email: 'Admin@Example.com',
        passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$somehash',
        role: 'super_admin',
        status: 'active',
      });

      await user.validate();
      expect(user.email).toBe('admin@example.com'); // Lowercase normalization
    });

    it('rejects an invalid email format', async () => {
      const user = new User({
        displayName: 'Test User',
        email: 'invalid-email-no-domain',
        passwordHash: 'hashed123',
      });

      await expect(user.validate()).rejects.toThrow(/Invalid email address format/);
    });

    it('rejects invalid roles', async () => {
      const user = new User({
        displayName: 'Test User',
        email: 'user@test.com',
        passwordHash: 'hashed123',
        role: 'unauthorized_hacker' as any,
      });

      await expect(user.validate()).rejects.toThrow();
    });

    it('strips passwordHash in toSafeJSON()', () => {
      const user = new User({
        displayName: 'Test User',
        email: 'user@test.com',
        passwordHash: 'secret_hash_value',
      });

      const safe = user.toSafeJSON();
      expect(safe.passwordHash).toBeUndefined();
      expect(safe.displayName).toBe('Test User');
    });

    it('defaults tokenVersion to 0 and accepts sessionsRevokedAt Date', async () => {
      const revokedDate = new Date();
      const user = new User({
        displayName: 'Test User',
        email: 'user@test.com',
        passwordHash: 'secret_hash_value',
        sessionsRevokedAt: revokedDate,
      });

      await user.validate();
      expect(user.tokenVersion).toBe(0);
      expect(user.sessionsRevokedAt).toEqual(revokedDate);
    });
  });

  describe('HostelFeeRecord Model', () => {
    it('validates a valid hostel fee record with default amount (260000 paise)', async () => {
      const record = new HostelFeeRecord({
        billingPeriod: '2026-10',
        status: 'pending',
      });

      await record.validate();
      expect(record.amountPaise).toBe(260000);
    });

    it('rejects invalid billing period formats', async () => {
      const record = new HostelFeeRecord({
        billingPeriod: '2026-13', // Invalid month
      });

      await expect(record.validate()).rejects.toThrow(/Billing period must be formatted/);
    });

    it('rejects negative fee amounts', async () => {
      const record = new HostelFeeRecord({
        billingPeriod: '2026-10',
        amountPaise: -100,
      });

      await expect(record.validate()).rejects.toThrow(/non-negative integer/);
    });
  });

  describe('MessBillingPeriod Model', () => {
    it('validates a fixed-mode period when fixedFeePaise is provided', async () => {
      const period = new MessBillingPeriod({
        billingPeriod: '2026-10',
        billingMode: 'fixed',
        fixedFeePaise: 350000,
      });

      await period.validate();
      expect(period.billingMode).toBe('fixed');
    });

    it('rejects fixed-mode when fixedFeePaise is missing or non-positive', async () => {
      const period = new MessBillingPeriod({
        billingPeriod: '2026-10',
        billingMode: 'fixed',
        fixedFeePaise: 0,
      });

      await expect(period.validate()).rejects.toThrow(/Fixed fee in paise must be a positive integer/);
    });

    it('validates a per_meal-mode period with meal pricing rates', async () => {
      const period = new MessBillingPeriod({
        billingPeriod: '2026-10',
        billingMode: 'per_meal',
        ratesPaise: {
          breakfast: 4000,
          lunch: 8000,
          snacks: 2000,
          dinner: 8000,
        },
      });

      await period.validate();
      expect(period.billingMode).toBe('per_meal');
    });
  });

  describe('MealRecord Model', () => {
    it('validates a valid meal attendance record', async () => {
      const meal = new MealRecord({
        date: '2026-10-18',
        billingPeriod: '2026-10',
        mealType: 'lunch',
        attended: true,
        ratePaise: 8000,
        costPaise: 8000,
        isChargeable: true,
      });

      await meal.validate();
      expect(meal.mealType).toBe('lunch');
    });

    it('rejects invalid meal types', async () => {
      const meal = new MealRecord({
        date: '2026-10-18',
        billingPeriod: '2026-10',
        mealType: 'midnight_snack' as any,
        attended: true,
        ratePaise: 5000,
        costPaise: 5000,
      });

      await expect(meal.validate()).rejects.toThrow();
    });

    it('rejects negative rates or costs', async () => {
      const meal = new MealRecord({
        date: '2026-10-18',
        billingPeriod: '2026-10',
        mealType: 'breakfast',
        ratePaise: -50,
      });

      await expect(meal.validate()).rejects.toThrow(/Rate must be a non-negative integer/);
    });
  });

  describe('OutsideExpense Model', () => {
    it('validates a valid outside expense with allowed category', async () => {
      const expense = new OutsideExpense({
        title: 'Campus Canteen Lunch',
        amountPaise: 12000,
        category: 'restaurants',
        paymentMethod: 'upi',
        date: '2026-10-18',
        billingPeriod: '2026-10',
      });

      await expense.validate();
      expect(expense.amountPaise).toBe(12000);
    });

    it('rejects an unsupported category', async () => {
      const expense = new OutsideExpense({
        title: 'Gaming Console',
        amountPaise: 2500000,
        category: 'electronics' as any,
        paymentMethod: 'credit_card',
        date: '2026-10-18',
        billingPeriod: '2026-10',
      });

      await expect(expense.validate()).rejects.toThrow();
    });

    it('rejects negative expense amounts', async () => {
      const expense = new OutsideExpense({
        title: 'Invalid Refund',
        amountPaise: -500,
        category: 'snacks',
        paymentMethod: 'cash',
        date: '2026-10-18',
        billingPeriod: '2026-10',
      });

      await expect(expense.validate()).rejects.toThrow(/Amount must be a positive integer/);
    });
  });

  describe('MonthlyBudget Model', () => {
    it('validates a monthly budget with breakdown', async () => {
      const budget = new MonthlyBudget({
        billingPeriod: '2026-10',
        totalBudgetPaise: 1200000, // ₹12,000
        categoryBudgetsPaise: {
          hostelAccommodationPaise: 260000,
          hostelMessPaise: 350000,
          restaurantsPaise: 200000,
        },
      });

      await budget.validate();
      expect(budget.totalBudgetPaise).toBe(1200000);
    });

    it('rejects non-positive total budget', async () => {
      const budget = new MonthlyBudget({
        billingPeriod: '2026-10',
        totalBudgetPaise: 0,
      });

      await expect(budget.validate()).rejects.toThrow(/Total budget must be a positive integer/);
    });
  });

  describe('PublishedReport Model', () => {
    it('validates a published report with aggregated snapshot in paise', async () => {
      const report = new PublishedReport({
        billingPeriod: '2026-10',
        isPublished: true,
        publishedAt: new Date(),
        publishedBy: new mongoose.Types.ObjectId(),
        summarySnapshot: {
          totalExpensePaise: 810000,
          hostelAccommodationFeePaise: 260000,
          totalMessExpensePaise: 310000,
          totalOutsideExpensePaise: 240000,
          totalBudgetPaise: 1000000,
          remainingBudgetPaise: 190000,
          messBillingMode: 'fixed',
        },
      });

      await report.validate();
      expect(report.summarySnapshot.totalExpensePaise).toBe(810000);
    });

    it('rejects report missing snapshot', async () => {
      const report = new PublishedReport({
        billingPeriod: '2026-10',
        isPublished: true,
      });

      await expect(report.validate()).rejects.toThrow();
    });
  });

  describe('AuditLog Model', () => {
    it('validates an immutable audit log entry', async () => {
      const audit = new AuditLog({
        performedBy: 'system_seed',
        action: 'CREATE',
        entityType: 'setting',
        entityId: 'global_config',
        changesSummary: 'Initialized default hostel baseline accommodation fee to 260000 paise',
      });

      await audit.validate();
      expect(audit.action).toBe('CREATE');
      expect(audit.entityType).toBe('setting');
    });

    it('rejects an invalid audit action', async () => {
      const audit = new AuditLog({
        performedBy: 'admin',
        action: 'DESTROY_ALL' as any,
        entityType: 'user',
        entityId: '123',
        changesSummary: 'Invalid action',
      });

      await expect(audit.validate()).rejects.toThrow(/Invalid audit action/);
    });
  });
});
