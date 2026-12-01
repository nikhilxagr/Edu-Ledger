import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import {
  OutsideExpense,
  MealRecord,
  MonthlyBudget,
  MonthlyBillingSummary,
  AuditLogEntry,
  AppSettings,
  HostelFeeSchedule,
  HostelPaymentStatus,
  MessBillingMode,
  CategoryBudgets,
  ToastMessage,
  User,
} from '../types';
import {
  INITIAL_APP_SETTINGS,
  INITIAL_USERS,
  INITIAL_HOSTEL_SCHEDULES,
  INITIAL_PERIOD_CONFIGS,
  INITIAL_MEAL_RECORDS,
  INITIAL_OUTSIDE_EXPENSES,
  INITIAL_BUDGETS,
  INITIAL_AUDIT_LOGS,
  PeriodConfig,
} from '../services/mockData';
import { formatINR } from '../utils/currency';
import { getCurrentMonthIST } from '../utils/plates';

interface DemoDataContextType {
  activePeriod: string;
  setActivePeriod: (period: string) => void;
  availablePeriods: string[];
  periodConfigs: Record<string, PeriodConfig>;
  hostelSchedules: HostelFeeSchedule[];
  mealRecords: MealRecord[];
  outsideExpenses: OutsideExpense[];
  budgets: Record<string, MonthlyBudget>;
  users: User[];
  auditLogs: AuditLogEntry[];
  appSettings: AppSettings;
  toasts: ToastMessage[];

  // Computed for activePeriod
  currentSummary: MonthlyBillingSummary;
  activeOutsideExpenses: OutsideExpense[];
  activeMealRecords: MealRecord[];
  getPeriodSummary: (period: string) => MonthlyBillingSummary;
  dailySpendingTrend: Array<{ date: string; hostel: number; mess: number; outside: number; total: number }>;
  categoryBreakdown: Array<{ category: string; label: string; amount: number; percentage: number }>;
  momComparison: Array<{ metric: string; current: number; previous: number; diff: number; diffPct: number }>;

  // Mutations
  addOutsideExpense: (expense: Omit<OutsideExpense, 'id' | 'createdAt'>) => void;
  updateOutsideExpense: (id: string, updates: Partial<OutsideExpense>) => void;
  deleteOutsideExpense: (id: string) => void;

  updateHostelFee: (period: string, rate: number, status: HostelPaymentStatus, remarks?: string) => void;
  addHostelFeeSchedule: (period: string, rate: number, notes?: string) => void;

  setMessMode: (period: string, mode: MessBillingMode) => void;
  updateFixedMessFee: (period: string, amount: number, status: HostelPaymentStatus, remarks?: string) => void;
  addMealRecord: (record: Omit<MealRecord, 'id' | 'cost'>) => void;
  updateMealRecord: (id: string, updates: Partial<MealRecord>) => void;
  deleteMealRecord: (id: string) => void;

  updateBudget: (period: string, totalBudget: number, categoryBudgets: CategoryBudgets, notes?: string) => void;
  togglePublishReport: (period: string, publish: boolean) => void;
  toggleUserStatus: (userId: string) => void;
  updateAppSettings: (settings: Partial<AppSettings>) => void;

  showToast: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  removeToast: (id: string) => void;
  downloadCSV: (period: string) => void;
  downloadPDF: (period: string) => void;
}

const DemoDataContext = createContext<DemoDataContextType | undefined>(undefined);

export const DemoDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePeriod, setActivePeriod] = useState<string>(() => {
    const cur = getCurrentMonthIST();
    return cur >= '2026-12' ? cur : '2026-12';
  });
  const [periodConfigs, setPeriodConfigs] = useState<Record<string, PeriodConfig>>(INITIAL_PERIOD_CONFIGS);
  const [hostelSchedules, setHostelSchedules] = useState<HostelFeeSchedule[]>(INITIAL_HOSTEL_SCHEDULES);
  const [mealRecords, setMealRecords] = useState<MealRecord[]>(INITIAL_MEAL_RECORDS);
  const [outsideExpenses, setOutsideExpenses] = useState<OutsideExpense[]>(INITIAL_OUTSIDE_EXPENSES);
  const [budgets, setBudgets] = useState<Record<string, MonthlyBudget>>(INITIAL_BUDGETS);
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(INITIAL_AUDIT_LOGS);
  const [appSettings, setAppSettings] = useState<AppSettings>(INITIAL_APP_SETTINGS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const availablePeriods = useMemo(() => {
    return Object.keys(periodConfigs).sort().reverse();
  }, [periodConfigs]);

  const showToast = useCallback((type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addAuditLog = useCallback(
    (action: AuditLogEntry['action'], entityType: AuditLogEntry['entityType'], entityId: string, details: string) => {
      const newEntry: AuditLogEntry = {
        id: `aud_${Date.now()}`,
        action,
        entityType,
        entityId,
        performedByName: 'Ramesh Sundaram (Warden)',
        performedByRole: 'super_admin',
        details,
        timestamp: new Date().toISOString(),
        ipAddress: '192.168.1.12',
      };
      setAuditLogs((prev) => [newEntry, ...prev]);
    },
    []
  );

  // Compute summary for a specific billing period
  const getPeriodSummary = useCallback(
    (period: string): MonthlyBillingSummary => {
      const config = periodConfigs[period] || {
        billingPeriod: period,
        isPublished: false,
        hostelFeeSnapshot: { rate: appSettings.defaultHostelFee, paymentStatus: 'pending' },
        messBillingMode: 'fixed',
        fixedMessFee: { amount: 3200, paymentStatus: 'pending' },
      };

      const hostelFee = config.hostelFeeSnapshot.rate;

      // Mess calculation: strictly mutually exclusive
      let totalMess = 0;
      if (config.messBillingMode === 'fixed') {
        totalMess = config.fixedMessFee?.amount || 0;
      } else {
        totalMess = mealRecords
          .filter((m) => m.billingPeriod === period && m.attended)
          .reduce((sum, m) => sum + m.cost, 0);
      }

      // Outside spending calculation
      const totalOutside = outsideExpenses
        .filter((e) => e.billingPeriod === period)
        .reduce((sum, e) => sum + e.amount, 0);

      const totalExpense = hostelFee + totalMess + totalOutside;
      const budget = budgets[period]?.totalBudget || 8000;
      const remaining = budget - totalExpense;
      const utilization = budget > 0 ? (totalExpense / budget) * 100 : 0;

      return {
        billingPeriod: period,
        isPublished: config.isPublished,
        publishedAt: config.publishedAt,
        hostelAccommodationFee: hostelFee,
        hostelFeeStatus: config.hostelFeeSnapshot.paymentStatus,
        messBillingMode: config.messBillingMode,
        totalMessExpense: totalMess,
        totalOutsideExpense: totalOutside,
        totalExpense,
        totalBudget: budget,
        remainingBudget: remaining,
        budgetUtilizationPct: Math.round(utilization * 10) / 10,
      };
    },
    [periodConfigs, mealRecords, outsideExpenses, budgets, appSettings.defaultHostelFee]
  );

  const currentSummary = useMemo(() => {
    return getPeriodSummary(activePeriod);
  }, [getPeriodSummary, activePeriod]);

  const activeOutsideExpenses = useMemo(() => {
    return outsideExpenses
      .filter((e) => e.billingPeriod === activePeriod)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [outsideExpenses, activePeriod]);

  const activeMealRecords = useMemo(() => {
    return mealRecords
      .filter((m) => m.billingPeriod === activePeriod)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [mealRecords, activePeriod]);

  // Daily Spending Trend for Recharts
  const dailySpendingTrend = useMemo(() => {
    const daysMap = new Map<string, { date: string; hostel: number; mess: number; outside: number; total: number }>();
    const period = activePeriod;
    const config = periodConfigs[period];

    // Initialize days 1..15 of the month
    for (let day = 1; day <= 15; day++) {
      const dateStr = `${period}-${day.toString().padStart(2, '0')}`;
      daysMap.set(dateStr, {
        date: dateStr,
        hostel: day === 1 ? (config?.hostelFeeSnapshot?.rate || 2600) : 0,
        mess: 0,
        outside: 0,
        total: day === 1 ? (config?.hostelFeeSnapshot?.rate || 2600) : 0,
      });
    }

    // Accumulate mess if per-meal
    if (config?.messBillingMode === 'per_meal') {
      activeMealRecords.forEach((m) => {
        if (m.attended && daysMap.has(m.date)) {
          const entry = daysMap.get(m.date)!;
          entry.mess += m.cost;
          entry.total += m.cost;
        }
      });
    } else if (config?.messBillingMode === 'fixed' && config.fixedMessFee?.amount) {
      // Show fixed mess on Day 2
      const day2 = `${period}-02`;
      if (daysMap.has(day2)) {
        const entry = daysMap.get(day2)!;
        entry.mess = config.fixedMessFee.amount;
        entry.total += config.fixedMessFee.amount;
      }
    }

    // Accumulate outside expenses
    activeOutsideExpenses.forEach((e) => {
      if (daysMap.has(e.date)) {
        const entry = daysMap.get(e.date)!;
        entry.outside += e.amount;
        entry.total += e.amount;
      }
    });

    return Array.from(daysMap.values());
  }, [activePeriod, periodConfigs, activeMealRecords, activeOutsideExpenses]);

  // Category breakdown for outside expenses
  const categoryBreakdown = useMemo(() => {
    const categoryNames: Record<string, string> = {
      restaurants: 'Restaurants & Canteen',
      street_food: 'Street Food & Chai',
      online_order: 'Online Delivery (Zomato/Swiggy)',
      snacks: 'Snacks & Munchies',
      groceries: 'Fruits & Groceries',
      beverages: 'Coffee & Beverages',
      other: 'Stationery & Miscellaneous',
    };

    const sums: Record<string, number> = {};
    let total = 0;

    activeOutsideExpenses.forEach((e) => {
      sums[e.category] = (sums[e.category] || 0) + e.amount;
      total += e.amount;
    });

    return Object.entries(sums)
      .map(([cat, amount]) => ({
        category: cat,
        label: categoryNames[cat] || cat,
        amount,
        percentage: total > 0 ? Math.round((amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [activeOutsideExpenses]);

  // Month-over-Month comparison
  const momComparison = useMemo(() => {
    const curr = currentSummary;
    const prev = getPeriodSummary('2026-09');

    const metrics = [
      { metric: 'Hostel Accommodation', current: curr.hostelAccommodationFee, previous: prev.hostelAccommodationFee },
      { metric: 'Hostel Mess Charges', current: curr.totalMessExpense, previous: prev.totalMessExpense },
      { metric: 'Outside Living Spend', current: curr.totalOutsideExpense, previous: prev.totalOutsideExpense },
      { metric: 'Total Net Expenditure', current: curr.totalExpense, previous: prev.totalExpense },
    ];

    return metrics.map((m) => {
      const diff = m.current - m.previous;
      const diffPct = m.previous > 0 ? Math.round((diff / m.previous) * 100) : 0;
      return { ...m, diff, diffPct };
    });
  }, [currentSummary, getPeriodSummary]);

  // Mutations
  const addOutsideExpense = useCallback(
    (expense: Omit<OutsideExpense, 'id' | 'createdAt'>) => {
      const newExpense: OutsideExpense = {
        ...expense,
        id: `exp_${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      setOutsideExpenses((prev) => [newExpense, ...prev]);
      addAuditLog(
        'CREATE',
        'outside_expense',
        newExpense.id,
        `Added expense: "${newExpense.title}" of ${formatINR(newExpense.amount)} in ${newExpense.category}`
      );
      showToast('success', 'Expense Recorded (Prototype State)', `Added ${formatINR(newExpense.amount)} to ${newExpense.billingPeriod}`);
    },
    [addAuditLog, showToast]
  );

  const updateOutsideExpense = useCallback(
    (id: string, updates: Partial<OutsideExpense>) => {
      setOutsideExpenses((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
      addAuditLog('UPDATE', 'outside_expense', id, `Updated expense ID ${id}`);
      showToast('success', 'Expense Updated', 'Changes reflected in active memory');
    },
    [addAuditLog, showToast]
  );

  const deleteOutsideExpense = useCallback(
    (id: string) => {
      const item = outsideExpenses.find((e) => e.id === id);
      setOutsideExpenses((prev) => prev.filter((e) => e.id !== id));
      addAuditLog('DELETE', 'outside_expense', id, `Deleted expense "${item?.title || id}"`);
      showToast('info', 'Expense Deleted', 'Removed from in-memory records');
    },
    [outsideExpenses, addAuditLog, showToast]
  );

  const updateHostelFee = useCallback(
    (period: string, rate: number, status: HostelPaymentStatus, remarks?: string) => {
      setPeriodConfigs((prev) => {
        const existing = prev[period] || {
          billingPeriod: period,
          isPublished: false,
          hostelFeeSnapshot: { rate: 2600, paymentStatus: 'pending' },
          messBillingMode: 'fixed',
        };
        return {
          ...prev,
          [period]: {
            ...existing,
            hostelFeeSnapshot: {
              ...existing.hostelFeeSnapshot,
              rate,
              paymentStatus: status,
              remarks: remarks || existing.hostelFeeSnapshot.remarks,
              paidDate: status === 'paid' ? new Date().toISOString() : existing.hostelFeeSnapshot.paidDate,
            },
          },
        };
      });
      addAuditLog('UPDATE', 'hostel_fee', period, `Updated hostel accommodation fee to ${formatINR(rate)} (${status}) for ${period}`);
      showToast('success', 'Hostel Fee Updated', `${period} fee set to ${formatINR(rate)} [${status}]`);
    },
    [addAuditLog, showToast]
  );

  const addHostelFeeSchedule = useCallback(
    (period: string, rate: number, notes?: string) => {
      const newSchedule: HostelFeeSchedule = {
        id: `hfs_${Date.now()}`,
        billingPeriod: period,
        monthlyRate: rate,
        effectiveFrom: `${period}-01T00:00:00Z`,
        notes,
        createdAt: new Date().toISOString(),
      };
      setHostelSchedules((prev) => [newSchedule, ...prev]);
      addAuditLog('CREATE', 'hostel_fee', newSchedule.id, `Created baseline fee schedule for ${period}: ${formatINR(rate)}`);
      showToast('success', 'Fee Schedule Added', `Baseline for ${period} is ${formatINR(rate)}`);
    },
    [addAuditLog, showToast]
  );

  const setMessMode = useCallback(
    (period: string, mode: MessBillingMode) => {
      setPeriodConfigs((prev) => {
        const existing = prev[period];
        if (!existing) return prev;
        return {
          ...prev,
          [period]: {
            ...existing,
            messBillingMode: mode,
          },
        };
      });
      addAuditLog(
        'UPDATE',
        'billing_period',
        period,
        `Toggled dining hall mode to "${mode === 'fixed' ? 'Fixed Monthly Mess Fee' : 'Per-Meal Dynamic Billing'}"`
      );
      showToast('info', 'Mess Mode Changed', `Switched ${period} to ${mode === 'fixed' ? 'Fixed Monthly Fee' : 'Per-Meal Dynamic'}`);
    },
    [addAuditLog, showToast]
  );

  const updateFixedMessFee = useCallback(
    (period: string, amount: number, status: HostelPaymentStatus, remarks?: string) => {
      setPeriodConfigs((prev) => {
        const existing = prev[period];
        if (!existing) return prev;
        return {
          ...prev,
          [period]: {
            ...existing,
            fixedMessFee: {
              amount,
              paymentStatus: status,
              remarks,
              paidDate: status === 'paid' ? new Date().toISOString() : undefined,
            },
          },
        };
      });
      addAuditLog('UPDATE', 'mess_log', period, `Set fixed monthly mess fee to ${formatINR(amount)} for ${period}`);
      showToast('success', 'Fixed Mess Fee Saved', `${formatINR(amount)} assigned to ${period}`);
    },
    [addAuditLog, showToast]
  );

  const addMealRecord = useCallback(
    (record: Omit<MealRecord, 'id' | 'cost'>) => {
      const cost = record.attended ? record.rate : 0;
      const newRecord: MealRecord = {
        ...record,
        id: `ml_${Date.now()}`,
        cost,
      };
      setMealRecords((prev) => [newRecord, ...prev]);
      addAuditLog('CREATE', 'mess_log', newRecord.id, `Logged ${record.mealType} on ${record.date} (${formatINR(cost)})`);
      showToast('success', 'Meal Logged', `${record.mealType} on ${record.date} recorded`);
    },
    [addAuditLog, showToast]
  );

  const updateMealRecord = useCallback(
    (id: string, updates: Partial<MealRecord>) => {
      setMealRecords((prev) =>
        prev.map((m) => {
          if (m.id !== id) return m;
          const attended = updates.attended !== undefined ? updates.attended : m.attended;
          const rate = updates.rate !== undefined ? updates.rate : m.rate;
          return {
            ...m,
            ...updates,
            cost: attended ? rate : 0,
          };
        })
      );
      addAuditLog('UPDATE', 'mess_log', id, `Updated meal log ID ${id}`);
      showToast('info', 'Meal Log Updated', 'Meal attendance/rate recalculated');
    },
    [addAuditLog, showToast]
  );

  const deleteMealRecord = useCallback(
    (id: string) => {
      setMealRecords((prev) => prev.filter((m) => m.id !== id));
      addAuditLog('DELETE', 'mess_log', id, `Removed meal log ID ${id}`);
      showToast('info', 'Meal Log Removed', 'Removed from in-memory records');
    },
    [addAuditLog, showToast]
  );

  const updateBudget = useCallback(
    (period: string, totalBudget: number, categoryBudgets: CategoryBudgets, notes?: string) => {
      setBudgets((prev) => ({
        ...prev,
        [period]: {
          id: `bgt_${period}`,
          billingPeriod: period,
          totalBudget,
          categoryBudgets,
          notes,
          createdAt: prev[period]?.createdAt || new Date().toISOString(),
        },
      }));
      addAuditLog('UPDATE', 'budget', period, `Updated monthly budget limit to ${formatINR(totalBudget)} for ${period}`);
      showToast('success', 'Budget Saved', `Monthly limit set to ${formatINR(totalBudget)}`);
    },
    [addAuditLog, showToast]
  );

  const togglePublishReport = useCallback(
    (period: string, publish: boolean) => {
      setPeriodConfigs((prev) => {
        const existing = prev[period];
        if (!existing) return prev;
        return {
          ...prev,
          [period]: {
            ...existing,
            isPublished: publish,
            publishedAt: publish ? new Date().toISOString() : undefined,
          },
        };
      });
      addAuditLog(
        publish ? 'PUBLISH' : 'UNPUBLISH',
        'billing_period',
        period,
        `${publish ? 'Published' : 'Unpublished'} expense report for billing period ${period}`
      );
      showToast(
        publish ? 'success' : 'warning',
        publish ? 'Report Published!' : 'Report Set to Draft',
        `Period ${period} is now ${publish ? 'publicly accessible' : 'hidden from public view'}`
      );
    },
    [addAuditLog, showToast]
  );

  const toggleUserStatus = useCallback(
    (userId: string) => {
      setUsers((prev) =>
        prev.map((u) => {
          if (u.id !== userId) return u;
          const newStatus = u.status === 'active' ? 'suspended' : 'active';
          addAuditLog('UPDATE', 'user', userId, `Changed status of ${u.fullName} to ${newStatus}`);
          showToast('info', 'User Status Changed', `${u.fullName} is now ${newStatus}`);
          return { ...u, status: newStatus };
        })
      );
    },
    [addAuditLog, showToast]
  );

  const updateAppSettings = useCallback(
    (updates: Partial<AppSettings>) => {
      setAppSettings((prev) => ({ ...prev, ...updates }));
      addAuditLog('SETTINGS_CHANGE', 'setting', 'appSettings', 'Updated application configuration settings');
      showToast('success', 'Settings Saved', 'System configurations updated');
    },
    [addAuditLog, showToast]
  );

  // Client-Side CSV Export (Generates real CSV blob and triggers browser download)
  const downloadCSV = useCallback(
    (period: string) => {
      const summary = getPeriodSummary(period);
      const expenses = outsideExpenses.filter((e) => e.billingPeriod === period);
      const meals = mealRecords.filter((m) => m.billingPeriod === period && m.attended);

      let csv = `STUDENT SPEND TRACKER - FINANCIAL REPORT\n`;
      csv += `Billing Period,${period}\n`;
      csv += `Currency,INR (₹)\n`;
      csv += `Hostel Accommodation Fee (₹),${summary.hostelAccommodationFee}\n`;
      csv += `Hostel Mess Billing Mode,${summary.messBillingMode}\n`;
      csv += `Total Mess Charges (₹),${summary.totalMessExpense}\n`;
      csv += `Total Outside Living Expenses (₹),${summary.totalOutsideExpense}\n`;
      csv += `Net Total Expense (₹),${summary.totalExpense}\n`;
      csv += `Monthly Budget (₹),${summary.totalBudget}\n`;
      csv += `Remaining Balance (₹),${summary.remainingBudget}\n\n`;

      csv += `ITEMIZED OUTSIDE EXPENSES\n`;
      csv += `ID,Title,Category,Amount (INR),Date,Payment Method,Notes\n`;
      expenses.forEach((e) => {
        csv += `"${e.id}","${e.title}","${e.category}",${e.amount},"${e.date}","${e.paymentMethod}","${e.notes || ''}"\n`;
      });

      if (summary.messBillingMode === 'per_meal') {
        csv += `\nITEMIZED MESS DINING CONSUMPTION\n`;
        csv += `ID,Date,Meal Type,Rate (INR),Cost (INR),Notes\n`;
        meals.forEach((m) => {
          csv += `"${m.id}","${m.date}","${m.mealType}",${m.rate},${m.cost},"${m.notes || ''}"\n`;
        });
      }

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `StudentSpendTracker-${period}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      showToast('success', 'CSV Report Downloaded', `Generated StudentSpendTracker-${period}.csv`);
    },
    [getPeriodSummary, outsideExpenses, mealRecords, showToast]
  );

  // Client-Side Synthetic PDF Preview / Download
  const downloadPDF = useCallback(
    (period: string) => {
      const summary = getPeriodSummary(period);
      // Create a print-friendly document or trigger printable view
      showToast('info', 'PDF Export Generated', `Report for ${period} (Total: ${formatINR(summary.totalExpense)}) prepared for download`);
      
      // We can create a synthetic PDF representation text or HTML print window
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(`
          <html>
            <head>
              <title>Student Spend Tracker - ${period} Report</title>
              <style>
                body { font-family: 'Segoe UI', sans-serif; padding: 40px; color: #1e293b; }
                h1 { color: #4338ca; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
                .badge { background: #e0e7ff; color: #3730a3; padding: 4px 8px; border-radius: 4px; font-size: 12px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; }
                th { background-color: #f1f5f9; }
                .total { font-weight: bold; background: #e2e8f0; }
                .footer { margin-top: 40px; font-size: 12px; color: #64748b; }
              </style>
            </head>
            <body>
              <h1>Student Spend Tracker</h1>
              <p><strong>Institution:</strong> ${appSettings.institutionName} | <strong>Hostel:</strong> ${appSettings.hostelName}</p>
              <p><strong>Billing Period:</strong> ${period} &nbsp; <span class="badge">Verified Public Report</span></p>
              
              <h2>Financial Summary</h2>
              <table>
                <tr><th>Cost Center</th><th>Amount (INR)</th><th>Status / Mode</th></tr>
                <tr><td>Hostel Accommodation Fee</td><td>${formatINR(summary.hostelAccommodationFee)}</td><td>${summary.hostelFeeStatus.toUpperCase()} (₹2,600 Baseline)</td></tr>
                <tr><td>Hostel Mess Dining Charges</td><td>${formatINR(summary.totalMessExpense)}</td><td>${summary.messBillingMode === 'fixed' ? 'Fixed Monthly Plan' : 'Per-Meal Dynamic Attendance'}</td></tr>
                <tr><td>Outside Living Expenditures</td><td>${formatINR(summary.totalOutsideExpense)}</td><td>Itemized Categorized Spend</td></tr>
                <tr class="total"><td>Net Total Expenditure</td><td>${formatINR(summary.totalExpense)}</td><td>Budget Utilization: ${summary.budgetUtilizationPct}%</td></tr>
              </table>

              <div class="footer">
                Generated securely by Student Spend Tracker Server-Side Audit Engine &bull; Currency: INR (₹)
              </div>
              <script>window.onload = function() { window.print(); }</script>
            </body>
          </html>
        `);
        printWindow.document.close();
      }
    },
    [getPeriodSummary, appSettings, showToast]
  );

  return (
    <DemoDataContext.Provider
      value={{
        activePeriod,
        setActivePeriod,
        availablePeriods,
        periodConfigs,
        hostelSchedules,
        mealRecords,
        outsideExpenses,
        budgets,
        users,
        auditLogs,
        appSettings,
        toasts,
        currentSummary,
        activeOutsideExpenses,
        activeMealRecords,
        getPeriodSummary,
        dailySpendingTrend,
        categoryBreakdown,
        momComparison,
        addOutsideExpense,
        updateOutsideExpense,
        deleteOutsideExpense,
        updateHostelFee,
        addHostelFeeSchedule,
        setMessMode,
        updateFixedMessFee,
        addMealRecord,
        updateMealRecord,
        deleteMealRecord,
        updateBudget,
        togglePublishReport,
        toggleUserStatus,
        updateAppSettings,
        showToast,
        removeToast,
        downloadCSV,
        downloadPDF,
      }}
    >
      {children}
    </DemoDataContext.Provider>
  );
};

export const useDemoData = (): DemoDataContextType => {
  const context = useContext(DemoDataContext);
  if (!context) {
    throw new Error('useDemoData must be used within a DemoDataProvider');
  }
  return context;
};
