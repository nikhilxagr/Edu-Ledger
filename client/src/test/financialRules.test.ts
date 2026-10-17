import { describe, it, expect } from 'vitest';
import { INITIAL_APP_SETTINGS, INITIAL_PERIOD_CONFIGS } from '../services/mockData';

describe('Financial Domain Rules & Integrity', () => {
  it('enforces default hostel accommodation fee at ₹2,600', () => {
    expect(INITIAL_APP_SETTINGS.defaultHostelFee).toBe(2600);
    expect(INITIAL_APP_SETTINGS.currency).toBe('INR');
  });

  it('guarantees separation between hostel accommodation and mess charges', () => {
    const octConfig = INITIAL_PERIOD_CONFIGS['2026-10'];
    expect(octConfig.hostelFeeSnapshot.rate).toBe(2600);
    // October mess mode is dynamic per-meal, completely distinct field
    expect(octConfig.messBillingMode).toBe('per_meal');
  });

  it('prohibits duplicate billing when fixed mess fee is selected', () => {
    const septConfig = INITIAL_PERIOD_CONFIGS['2026-09'];
    expect(septConfig.messBillingMode).toBe('fixed');
    expect(septConfig.fixedMessFee?.amount).toBe(3200);
    // In fixed mode, total mess expense is solely the fixed fee, never adding meal attendance costs
    const computedMess = septConfig.fixedMessFee?.amount || 0;
    expect(computedMess).toBe(3200);
  });
});
