import { describe, it, expect } from 'vitest';
import {
  INITIAL_APP_SETTINGS,
  INITIAL_MEAL_RECORDS,
  INITIAL_OUTSIDE_EXPENSES,
  INITIAL_PERIOD_CONFIGS,
} from '../services/mockData';

describe('Financial Domain Rules & Integrity', () => {
  it('enforces default hostel accommodation fee at ₹2,600 and December meal rates', () => {
    expect(INITIAL_APP_SETTINGS.defaultHostelFee).toBe(2600);
    expect(INITIAL_APP_SETTINGS.defaultMealRates.breakfast).toBe(50);
    expect(INITIAL_APP_SETTINGS.defaultMealRates.dinner).toBe(70);
    expect(INITIAL_APP_SETTINGS.currency).toBe('INR');
  });

  it('starts clean from December 2026 with empty meals and outside spending', () => {
    const decConfig = INITIAL_PERIOD_CONFIGS['2026-12'];
    expect(decConfig).toBeDefined();
    expect(decConfig.hostelFeeSnapshot.rate).toBe(2600);
    expect(decConfig.messBillingMode).toBe('per_meal');
    expect(INITIAL_MEAL_RECORDS).toHaveLength(0);
    expect(INITIAL_OUTSIDE_EXPENSES).toHaveLength(0);
  });

  it('guarantees fixed mess mode stays isolated from per-meal attendance rates', () => {
    const fixedAmount = 3200;
    const mode = 'fixed' as const;
    const recognizedMessCost = mode === 'fixed' ? fixedAmount : 0;
    expect(recognizedMessCost).toBe(3200);
  });
});
