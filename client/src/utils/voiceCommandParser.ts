import { MealType, OutsideExpenseCategory, PaymentMethod } from '../types';
import { getTodayIST } from './plates';

export interface ParsedMealAction {
  kind: 'meal';
  mealType: MealType;
  plates: number;
  splitPersons: number;
  ratePaise: number;
  summary: string;
}

export interface ParsedOutsideAction {
  kind: 'outside';
  title: string;
  amountPaise: number;
  category: OutsideExpenseCategory;
  paymentMethod: PaymentMethod;
  summary: string;
}

export type ParsedVoiceAction = ParsedMealAction | ParsedOutsideAction;

export interface ParsedVoiceCommand {
  rawText: string;
  targetDate: string;
  actions: ParsedVoiceAction[];
}

const WORD_NUMBERS: Record<string, number> = {
  zero: 0,
  one: 1,
  ek: 1,
  single: 1,
  a: 1,
  two: 2,
  do: 2,
  double: 2,
  twice: 2,
  three: 3,
  teen: 3,
  triple: 3,
  four: 4,
  char: 4,
  half: 0.5,
  aadha: 0.5,
  adha: 0.5,
  quarter: 0.25,
};

function normalizeSpokenNumbers(text: string): string {
  return text
    .toLowerCase()
    .replace(/\bto\b(?=\s*plates?\b)/g, '2')
    .replace(/\bfor\b(?=\s*plates?\b)/g, '4')
    .replace(/\b(zero|one|ek|two|do|three|teen|four|char|half|aadha|adha)\b/g, (m) =>
      String(WORD_NUMBERS[m] ?? m)
    );
}

function shiftDays(isoDate: string, delta: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function inferOutsideCategory(text: string): OutsideExpenseCategory {
  if (/zomato|swiggy|blinkit|zepto|online|delivery/.test(text)) return 'online_order';
  if (/grocery|groceries|milk|fruit|sabzi|vegetable/.test(text)) return 'groceries';
  if (/canteen|restaurant|cafe|hotel|thali|pizza|burger|biryani/.test(text)) return 'restaurants';
  if (/snack|biscuit|chips|maggie|maggi/.test(text)) return 'snacks';
  if (/coffee|juice|shake|lassi|cold drink/.test(text)) return 'beverages';
  return 'street_food';
}

function inferPaymentMethod(text: string): PaymentMethod {
  if (/\bcash\b/.test(text)) return 'cash';
  if (/\bcard\b/.test(text)) return 'debit_card';
  return 'upi';
}

function extractTargetDate(text: string, fallbackDate: string): string {
  if (/\byesterday\b|\bkal\b/.test(text)) {
    return shiftDays(getTodayIST(), -1);
  }
  if (/\btoday\b|\baaj\b/.test(text)) {
    return getTodayIST();
  }
  return fallbackDate;
}

function parseMealClause(
  clause: string,
  ratesRupees: Record<MealType, number>
): ParsedMealAction | null {
  let mealType: MealType | null = null;
  if (/\bbreakfast\b|\bnashta\b/.test(clause)) mealType = 'breakfast';
  else if (/\bdinner\b|\brat\b/.test(clause)) mealType = 'dinner';
  else if (/\blunch\b|\bdopahar\b/.test(clause)) mealType = 'lunch';
  else if (/\bsnacks?\b/.test(clause)) mealType = 'snacks';

  if (!mealType) return null;

  const baseRate = ratesRupees[mealType] ?? 50;
  const plateMatch = clause.match(/(\d+(?:\.\d+)?)\s*(?:plate|plates|thali|full)\b/);
  const personMatch = clause.match(/(\d+)\s*(?:person|persons|people|share|sharing|logo|log|way)\b/);
  const explicitRsMatch = clause.match(/(?:rs\.?|₹|rupees?)\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*(?:rs\.?|₹|rupees?)\b/);

  let plates = 1;
  let splitPersons = 1;
  let costPaise = Math.round(baseRate * 100);

  if (/\bhalf\b|0\.5/.test(clause) || /\bdouble\s*share\b/.test(clause)) {
    plates = 0.5;
    splitPersons = 2;
    costPaise = Math.round((baseRate * 100) / 2);
  } else if (personMatch) {
    splitPersons = Math.max(1, parseInt(personMatch[1], 10));
    const explicitPlates = plateMatch ? parseFloat(plateMatch[1]) : null;
    if (explicitPlates !== null && explicitPlates > 0) {
      plates = explicitPlates / splitPersons;
      costPaise = Math.round((explicitPlates * baseRate * 100) / splitPersons);
    } else if (splitPersons === 2) {
      // 1 plate divided by 2 -> ₹25 breakfast / ₹35 dinner
      plates = 0.5;
      costPaise = Math.round((baseRate * 100) / 2);
    } else if (splitPersons === 3) {
      // 2 plates shared by 3 persons -> ₹46.67 at ₹70 rate (~46/47)
      plates = 2 / 3;
      costPaise = Math.round((2 * baseRate * 100) / 3);
    } else {
      plates = 1 / splitPersons;
      costPaise = Math.round((baseRate * 100) / splitPersons);
    }
  } else if (plateMatch) {
    plates = Math.max(0.25, parseFloat(plateMatch[1]));
    costPaise = Math.round(plates * baseRate * 100);
  } else if (explicitRsMatch) {
    const rs = parseFloat(explicitRsMatch[1] || explicitRsMatch[2]);
    if (Number.isFinite(rs) && rs > 0) {
      costPaise = Math.round(rs * 100);
      plates = Number((rs / baseRate).toFixed(2));
    }
  } else {
    // Check standalone number at end like "breakfast 2" (<= 6 treated as plates, >= 10 as rupees)
    const bareNum = clause.match(/\b(\d+(?:\.\d+)?)\b/);
    if (bareNum) {
      const val = parseFloat(bareNum[1]);
      if (val > 0 && val <= 6) {
        plates = val;
        costPaise = Math.round(val * baseRate * 100);
      } else if (val >= 10) {
        costPaise = Math.round(val * 100);
        plates = Number((val / baseRate).toFixed(2));
      }
    }
  }

  const plateLabel =
    splitPersons > 1
      ? `shared ${splitPersons} ways`
      : `${Number.isInteger(plates) ? plates : plates.toFixed(2)} plate${plates === 1 ? '' : 's'}`;

  return {
    kind: 'meal',
    mealType,
    plates,
    splitPersons,
    ratePaise: costPaise,
    summary: `${mealType[0].toUpperCase()}${mealType.slice(1)} (${plateLabel}) - ₹${(
      costPaise / 100
    ).toFixed(costPaise % 100 === 0 ? 0 : 2)}`,
  };
}

function parseOutsideClause(clause: string): ParsedOutsideAction | null {
  const numMatch = clause.match(/(?:rs\.?|₹|rupees?)?\s*(\d+(?:\.\d+)?)\s*(?:rs\.?|₹|rupees?)?/);
  if (!numMatch) return null;
  const amountRs = parseFloat(numMatch[1]);
  if (!Number.isFinite(amountRs) || amountRs <= 0) return null;

  const cleanedTitle = clause
    .replace(/\b(outside|outdoor|add|log|record|spent|spend|expense|food|rs\.?|rupees?|upi|cash|card|today|yesterday|for|on|of|at)\b/gi, ' ')
    .replace(/(?:rs\.?|₹)\s*\d+(?:\.\d+)?|\b\d+(?:\.\d+)?\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const title = cleanedTitle
    ? cleanedTitle.replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Outside Food';

  const amountPaise = Math.round(amountRs * 100);
  const category = inferOutsideCategory(clause);
  const paymentMethod = inferPaymentMethod(clause);

  return {
    kind: 'outside',
    title,
    amountPaise,
    category,
    paymentMethod,
    summary: `${title} (${category.replace('_', ' ')}) - ₹${amountRs}`,
  };
}

export function parseVoiceExpenseCommand(
  rawInput: string,
  options: {
    selectedDate: string;
    mealRates?: Partial<Record<MealType, number>>;
  }
): ParsedVoiceCommand {
  const normalized = normalizeSpokenNumbers(rawInput.trim());
  const rates: Record<MealType, number> = {
    breakfast: options.mealRates?.breakfast ?? 50,
    lunch: options.mealRates?.lunch ?? 70,
    snacks: options.mealRates?.snacks ?? 25,
    dinner: options.mealRates?.dinner ?? 70,
  };

  const targetDate = extractTargetDate(normalized, options.selectedDate);
  const clauses = normalized
    .split(/\s*(?:\band\b|\bplus\b|,|\+|&)\s*/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const actions: ParsedVoiceAction[] = [];

  for (const clause of clauses) {
    const mealAction = parseMealClause(clause, rates);
    if (mealAction) {
      actions.push(mealAction);
      continue;
    }

    const outsideAction = parseOutsideClause(clause);
    if (outsideAction) {
      actions.push(outsideAction);
    }
  }

  return {
    rawText: rawInput.trim(),
    targetDate,
    actions,
  };
}
