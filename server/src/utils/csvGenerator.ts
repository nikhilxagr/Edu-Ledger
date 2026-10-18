import { paiseToRupeesString } from './money.js';

export interface ReportCsvData {
  billingPeriod: string;
  isPublished: boolean;
  version: number;
  generatedAt: Date | string;
  publishedAt?: Date | string | null;
  summarySnapshot: {
    totalExpensePaise: number;
    hostelAccommodationFeePaise: number;
    totalMessExpensePaise: number;
    totalOutsideExpensePaise: number;
    totalBudgetPaise: number;
    remainingBudgetPaise: number | null;
    budgetUtilizationPct?: number;
    messBillingMode: 'fixed' | 'per_meal';
    amountChargedPaise?: number;
    amountPaidPaise?: number;
    outstandingAmountPaise?: number;
    averageDailySpendingPaise?: number;
    highestSpendingDayDate?: string;
    highestSpendingDayAmountPaise?: number;
    categoryBreakdownPaise?: Record<string, number> | Map<string, number>;
  };
  charts?: {
    outsideCategoryBreakdown?: Array<{
      category: string;
      name: string;
      amountPaise: number;
      percentage: number;
      count: number;
    }>;
    weeklySummary?: Array<{
      weekNumber: number;
      label: string;
      startDate: string;
      endDate: string;
      totalPaise: number;
    }>;
  };
}

/**
 * Sanitizes a field against CSV formula injection (CSV Injection / CWE-1236).
 * Values starting with =, +, -, @, tab, or carriage return are prefixed with a single quote.
 */
export const sanitizeCsvCell = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);

  // Check for formula injection triggers
  const formulaChars = ['=', '+', '-', '@', '\t', '\r'];
  let safeStr = str;
  if (formulaChars.some((char) => str.startsWith(char))) {
    // If it's a negative number like -500, we check if it is purely numeric
    if (!/^-?\d+(\.\d+)?$/.test(str)) {
      safeStr = `'${str}`;
    }
  }

  // Escape quotes and wrap in quotes if contains comma, quote, or newline
  if (safeStr.includes('"') || safeStr.includes(',') || safeStr.includes('\n') || safeStr.includes('\r')) {
    return `"${safeStr.replace(/"/g, '""')}"`;
  }
  return safeStr;
};

/**
 * Generates an authoritative, formula-injection-safe CSV string for a monthly financial report.
 */
export const generateReportCsv = (data: ReportCsvData): string => {
  const rows: string[][] = [];

  // Metadata Section
  rows.push(['# STUDENT SPEND TRACKER - MONTHLY FINANCIAL STATEMENT']);
  rows.push(['Reporting Period', sanitizeCsvCell(data.billingPeriod)]);
  rows.push(['Publication Status', sanitizeCsvCell(data.isPublished ? `Published (v${data.version})` : 'Draft Preview')]);
  rows.push(['Report Version', sanitizeCsvCell(data.version)]);
  rows.push(['Generated At (UTC)', sanitizeCsvCell(new Date(data.generatedAt).toISOString())]);
  rows.push(['Published At (UTC)', sanitizeCsvCell(data.publishedAt ? new Date(data.publishedAt).toISOString() : 'N/A')]);
  rows.push(['Base Currency', 'INR (Indian Rupee)']);
  rows.push([]);

  // Section 1: Executive Summary & Cost Centers
  rows.push(['# FINANCIAL SUMMARY & COST CENTERS']);
  rows.push([
    'Cost Center / Metric',
    'Recognized Expenditure (INR)',
    'Budget Target (INR)',
    'Utilization (%)',
    'Recognition & Governance Rules',
  ]);

  const snap = data.summarySnapshot;
  const budgetRupees = snap.totalBudgetPaise > 0 ? paiseToRupeesString(snap.totalBudgetPaise) : 'N/A';
  const util = snap.totalBudgetPaise > 0 ? `${(snap.budgetUtilizationPct ?? (snap.totalExpensePaise / snap.totalBudgetPaise) * 100).toFixed(2)}%` : 'N/A';

  rows.push([
    'Hostel Accommodation Charges',
    paiseToRupeesString(snap.hostelAccommodationFeePaise),
    'N/A',
    'N/A',
    'Fixed ₹2,600 baseline rate; strictly segregated from dining charges',
  ]);

  rows.push([
    'Hostel Mess Dining',
    paiseToRupeesString(snap.totalMessExpensePaise),
    'N/A',
    'N/A',
    snap.messBillingMode === 'fixed'
      ? 'Fixed monthly plan (individual meal logs flagged non-chargeable)'
      : 'Per-meal dynamic attendance billing',
  ]);

  rows.push([
    'Outside Living Expenses',
    paiseToRupeesString(snap.totalOutsideExpensePaise),
    'N/A',
    'N/A',
    'Sum of 7 itemized categories; counted once each',
  ]);

  rows.push([
    'Total Recognized Expenditure',
    paiseToRupeesString(snap.totalExpensePaise),
    budgetRupees,
    util,
    'Authoritative period total expenditure',
  ]);

  rows.push([
    'Remaining Monthly Budget',
    snap.remainingBudgetPaise !== null ? paiseToRupeesString(snap.remainingBudgetPaise) : 'N/A',
    budgetRupees,
    'N/A',
    snap.totalBudgetPaise > 0 && snap.totalExpensePaise > snap.totalBudgetPaise ? 'EXCEEDED' : 'Within Budget Limit',
  ]);

  rows.push([]);

  // Section 2: Payment Settlement Ledger
  rows.push(['# PAYMENT SETTLEMENT LEDGER']);
  rows.push(['Payment Metric', 'Amount (INR)', 'Settlement Status', 'Audit Invariant']);

  const chargedPaise = snap.amountChargedPaise ?? (snap.hostelAccommodationFeePaise + snap.totalMessExpensePaise);
  const paidPaise = snap.amountPaidPaise ?? chargedPaise;
  const outstandingPaise = snap.outstandingAmountPaise ?? Math.max(0, chargedPaise - paidPaise);

  rows.push([
    'Total Assessed Charges',
    paiseToRupeesString(chargedPaise),
    'Assessed Liability',
    'Total liabilities assessed for period',
  ]);

  rows.push([
    'Total Amount Paid',
    paiseToRupeesString(paidPaise),
    'Settled',
    'Settles assessed charge; does not add duplicate expenditure',
  ]);

  rows.push([
    'Outstanding Balance',
    paiseToRupeesString(outstandingPaise),
    outstandingPaise === 0 ? 'Cleared' : 'Pending',
    'Unsettled liabilities',
  ]);

  rows.push([]);

  // Section 3: Outside Spending by Category
  rows.push(['# OUTSIDE SPENDING BY CATEGORY']);
  rows.push(['Category', 'Expenditure (INR)', 'Percentage of Outside Spend (%)', 'Transaction Count']);

  if (data.charts?.outsideCategoryBreakdown && data.charts.outsideCategoryBreakdown.length > 0) {
    data.charts.outsideCategoryBreakdown.forEach((item) => {
      rows.push([
        item.name || item.category,
        paiseToRupeesString(item.amountPaise),
        `${item.percentage.toFixed(2)}%`,
        String(item.count),
      ]);
    });
  } else if (snap.categoryBreakdownPaise) {
    const entries = snap.categoryBreakdownPaise instanceof Map
      ? Array.from(snap.categoryBreakdownPaise.entries())
      : Object.entries(snap.categoryBreakdownPaise);

    const totalOut = snap.totalOutsideExpensePaise || 1;
    entries.forEach(([cat, amt]) => {
      const paiseAmt = Number(amt);
      rows.push([
        cat.replace(/_/g, ' ').toUpperCase(),
        paiseToRupeesString(paiseAmt),
        `${((paiseAmt / totalOut) * 100).toFixed(2)}%`,
        'N/A',
      ]);
    });
  } else {
    rows.push(['No outside categories logged', '0.00', '0.00%', '0']);
  }

  rows.push([]);

  // Section 4: Weekly Spending Trends
  if (data.charts?.weeklySummary && data.charts.weeklySummary.length > 0) {
    rows.push(['# WEEKLY SPENDING SUMMARY']);
    rows.push(['Week Label', 'Start Date', 'End Date', 'Total Spend (INR)']);
    data.charts.weeklySummary.forEach((w) => {
      rows.push([w.label, w.startDate, w.endDate, paiseToRupeesString(w.totalPaise)]);
    });
    rows.push([]);
  }

  // Section 5: Governance & Audit Disclaimer
  rows.push(['# FINANCIAL GOVERNANCE DISCLAIMER']);
  rows.push(['Notice', 'Generated authoritatively by Student Spend Tracker. No private student transactions exposed.']);

  // Convert array of rows to CSV string with UTF-8 BOM
  const csvBody = rows.map((row) => row.map(sanitizeCsvCell).join(',')).join('\r\n');
  return `\uFEFF${csvBody}`;
};
