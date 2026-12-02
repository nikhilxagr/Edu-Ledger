import { describe, expect, it } from 'vitest';
import { parseVoiceExpenseCommand } from '../utils/voiceCommandParser';

describe('Voice Expense & Meal Command Parser', () => {
  const opts = {
    selectedDate: '2026-12-04',
    mealRates: { breakfast: 50, lunch: 70, snacks: 25, dinner: 70 },
  };

  it('parses multi-meal command "Breakfast 2 plate and dinner 2 plate" cleanly', () => {
    const res = parseVoiceExpenseCommand('Breakfast 2 plate and dinner 2 plate', opts);
    expect(res.targetDate).toBe('2026-12-04');
    expect(res.actions).toHaveLength(2);

    const [breakfast, dinner] = res.actions;
    expect(breakfast.kind).toBe('meal');
    if (breakfast.kind === 'meal') {
      expect(breakfast.mealType).toBe('breakfast');
      expect(breakfast.plates).toBe(2);
      expect(breakfast.ratePaise).toBe(10000); // ₹100
    }

    expect(dinner.kind).toBe('meal');
    if (dinner.kind === 'meal') {
      expect(dinner.mealType).toBe('dinner');
      expect(dinner.plates).toBe(2);
      expect(dinner.ratePaise).toBe(14000); // ₹140
    }
  });

  it('calculates 2-person and 3-person sharing cleanly at ₹50 breakfast and ₹70 dinner', () => {
    const doubleShare = parseVoiceExpenseCommand('breakfast 2 person and dinner 2 person', opts);
    expect(doubleShare.actions[0].kind).toBe('meal');
    if (doubleShare.actions[0].kind === 'meal') {
      expect(doubleShare.actions[0].ratePaise).toBe(2500); // ₹25
    }
    if (doubleShare.actions[1].kind === 'meal') {
      expect(doubleShare.actions[1].ratePaise).toBe(3500); // ₹35
    }

    const threePersonDinner = parseVoiceExpenseCommand('dinner 3 person', opts);
    expect(threePersonDinner.actions).toHaveLength(1);
    if (threePersonDinner.actions[0].kind === 'meal') {
      // 2 plates shared across 3 persons = 14000 / 3 = 4667 paise (~₹46.67)
      expect(threePersonDinner.actions[0].ratePaise).toBe(4667);
    }
  });

  it('parses outside spending items and categories', () => {
    const res = parseVoiceExpenseCommand('Chai samosa 45 rupees cash', opts);
    expect(res.actions).toHaveLength(1);
    const out = res.actions[0];
    expect(out.kind).toBe('outside');
    if (out.kind === 'outside') {
      expect(out.amountPaise).toBe(4500);
      expect(out.paymentMethod).toBe('cash');
      expect(out.title.toLowerCase()).toContain('chai');
    }
  });
});
