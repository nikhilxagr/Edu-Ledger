import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  CalendarDays,
  CreditCard,
  FileText,
  LayoutDashboard,
  ShieldCheck,
  Home,
  UtensilsCrossed,
  Receipt,
  Wallet,
  PiggyBank,
  TrendingUp,
  Lock,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { MonthSelector } from '../components/ui/MonthSelector';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useDemoData } from '../context/DemoDataContext';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { formatINR } from '../utils/currency';
import { getCurrentMonthIST } from '../utils/plates';

interface LandingOverviewResponse {
  success: boolean;
  data?: {
    kpis?: {
      hostelAccommodationChargesPaise: number;
      messExpenditurePaise: number;
      outsideSpendingPaise: number;
      totalRecognizedExpenditurePaise: number;
      monthlyBudgetPaise?: number;
      remainingBudgetPaise?: number | null;
      budgetUtilizationPct?: number;
      isOverBudget?: boolean;
      averageDailySpending?: {
        amountPaise: number;
        daysElapsed: number;
        daysInMonth: number;
        explanation: string;
      };
      highestSpendingDay?: {
        date: string;
        amountPaise: number;
      } | null;
    };
    paymentLedger?: {
      totalChargedPaise?: number;
      totalPaidPaise?: number;
      totalOutstandingPaise?: number;
      hostelStatus?: 'paid' | 'pending' | 'waived';
      messMode?: 'fixed' | 'per_meal';
    };
    mealBreakdown?: {
      breakfastPaise: number;
      breakfastCount: number;
      lunchPaise: number;
      lunchCount: number;
      snacksPaise: number;
      snacksCount: number;
      dinnerPaise: number;
      dinnerCount: number;
    };
  };
}

export const LandingPage: React.FC = () => {
  const { activePeriod, setActivePeriod, currentSummary, activeMealRecords, periodConfigs } = useDemoData();
  const { isAdmin } = useAuth();
  const currentMonth = getCurrentMonthIST();
  const effectivePeriod = isAdmin ? activePeriod : currentMonth;
  const [liveData, setLiveData] = useState<LandingOverviewResponse['data'] | null>(null);

  useEffect(() => {
    if (!isAdmin && activePeriod !== currentMonth) {
      setActivePeriod(currentMonth);
    }
  }, [isAdmin, activePeriod, currentMonth, setActivePeriod]);

  useEffect(() => {
    let cancelled = false;
    void apiClient
      .get<LandingOverviewResponse>('/public/overview', { params: { period: effectivePeriod } })
      .then((res) => {
        if (!cancelled && res.success && res.data) {
          setLiveData(res.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLiveData(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [effectivePeriod]);

  const kpis = liveData?.kpis;
  const hostelFee = kpis
    ? kpis.hostelAccommodationChargesPaise / 100
    : currentSummary.hostelAccommodationFee;
  const messExpense = kpis ? kpis.messExpenditurePaise / 100 : currentSummary.totalMessExpense;
  const outsideExpense = kpis
    ? kpis.outsideSpendingPaise / 100
    : currentSummary.totalOutsideExpense;
  const totalRecognized = kpis
    ? kpis.totalRecognizedExpenditurePaise / 100
    : currentSummary.totalExpense;
  const budget =
    kpis && kpis.monthlyBudgetPaise !== undefined
      ? kpis.monthlyBudgetPaise / 100
      : currentSummary.totalBudget;
  const remainingBudget =
    kpis && kpis.remainingBudgetPaise !== undefined && kpis.remainingBudgetPaise !== null
      ? kpis.remainingBudgetPaise / 100
      : currentSummary.remainingBudget;
  const averageDaily =
    kpis?.averageDailySpending !== undefined
      ? kpis.averageDailySpending.amountPaise / 100
      : Math.round(totalRecognized / 30);
  const highestDay = kpis?.highestSpendingDay || null;
  const messPlusOutsideTotal = messExpense + outsideExpense;

  const fallbackConfig = periodConfigs[effectivePeriod];
  const hostelStatus =
    liveData?.paymentLedger?.hostelStatus ||
    fallbackConfig?.hostelFeeSnapshot?.paymentStatus ||
    'pending';
  const messMode =
    liveData?.paymentLedger?.messMode || fallbackConfig?.messBillingMode || 'per_meal';

  const localMealTotals = useMemo(() => {
    let breakfast = 0;
    let breakfastCount = 0;
    let dinner = 0;
    let dinnerCount = 0;
    for (const record of activeMealRecords) {
      if (!record.attended) continue;
      if (record.mealType === 'breakfast') {
        breakfast += record.cost;
        breakfastCount += 1;
      } else if (record.mealType === 'dinner') {
        dinner += record.cost;
        dinnerCount += 1;
      }
    }
    return { breakfast, breakfastCount, dinner, dinnerCount };
  }, [activeMealRecords]);

  const breakfastTotal = liveData?.mealBreakdown
    ? liveData.mealBreakdown.breakfastPaise / 100
    : localMealTotals.breakfast;
  const breakfastCount = liveData?.mealBreakdown
    ? liveData.mealBreakdown.breakfastCount
    : localMealTotals.breakfastCount;
  const dinnerTotal = liveData?.mealBreakdown
    ? liveData.mealBreakdown.dinnerPaise / 100
    : localMealTotals.dinner;
  const dinnerCount = liveData?.mealBreakdown
    ? liveData.mealBreakdown.dinnerCount
    : localMealTotals.dinnerCount;

  const quickActions = [
    {
      label: 'Meal Calendar',
      meta: 'Date & meal split',
      to: '/calendar',
      icon: <CalendarDays className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
    },
    {
      label: 'Expense Overview',
      meta: 'Mess & outside totals',
      to: '/dashboard',
      icon: <LayoutDashboard className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
    },
    ...(isAdmin
      ? [
          {
            label: 'Monthly Reports',
            meta: 'CSV & PDF exports',
            to: '/reports',
            icon: <FileText className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
          },
          {
            label: 'Payments',
            meta: 'Room & mess status',
            to: '/payments',
            icon: <CreditCard className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6 sm:space-y-8 pb-6">
      {/* Hero & Top Mess Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-stretch pt-1 sm:pt-3">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-4 py-1">
          <div className="space-y-2.5">
            <h1 className="text-2xl sm:text-4xl font-semibold text-neutral-900 tracking-tight leading-tight">
              Student Hostel &amp; Mess Ledger
            </h1>
            <p className="text-sm sm:text-base text-neutral-600 max-w-xl leading-relaxed">
              {isAdmin
                ? 'Live monthly totals across hostel mess dining, outside spending, and hostel room fees in INR.'
                : 'Read-only current month totals for hostel mess dining and outside spending in INR.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 pt-1">
            <Link to="/dashboard" className="w-full sm:w-auto">
              <Button
                variant="primary"
                size="md"
                fullWidth
                iconRight={<ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
              >
                View Full Overview
              </Button>
            </Link>
            <Link to="/calendar" className="w-full sm:w-auto">
              <Button variant="outline" size="md" fullWidth>
                Meal Calendar
              </Button>
            </Link>
          </div>
        </div>

        {/* First Highlighted Card: Hostel Mess Total */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-neutral-200 p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span className="text-xs font-medium text-neutral-500 block">
                Hostel Mess Total ({effectivePeriod})
              </span>
              <div className="text-3xl font-semibold text-emerald-700 font-mono tabular-nums mt-1">
                {formatINR(messExpense, messExpense % 1 !== 0)}
              </div>
            </div>
            {isAdmin ? (
              <MonthSelector showPublicationBadge={false} />
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-neutral-100 border border-neutral-200 text-xs font-medium text-neutral-700 tabular-nums">
                Current month · {effectivePeriod}
              </span>
            )}
          </div>

          <div className="border-t border-neutral-200 pt-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-neutral-600">
              <span>
                Breakfast (Morning){breakfastCount > 0 ? ` · ${breakfastCount}` : ''}
              </span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatINR(breakfastTotal, breakfastTotal % 1 !== 0)}
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-600">
              <span>Dinner{dinnerCount > 0 ? ` · ${dinnerCount}` : ''}</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatINR(dinnerTotal, dinnerTotal % 1 !== 0)}
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500 pt-1 border-t border-neutral-100">
              <span>Mess + Outside Spending</span>
              <span className="font-mono font-semibold text-neutral-900 tabular-nums">
                {formatINR(messPlusOutsideTotal, messPlusOutsideTotal % 1 !== 0)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* All Category Totals Grid (Like Admin Panel: Mess First, Outside, Room Fee, Combined & Budget) */}
      <section aria-label="Monthly Financial Totals" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-neutral-500">
            All Monthly Totals · {effectivePeriod}
          </h2>
          <span className="text-xs font-mono text-neutral-500 tabular-nums">Read-only ledger</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* 1. Hostel Mess Card (Shown First) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-neutral-900">1. Hostel Mess Total</h3>
                  <p className="text-xs text-neutral-500">Breakfast, dinner &amp; shared plates</p>
                </div>
              </div>
              <StatusBadge
                status={messMode === 'fixed' ? 'Fixed' : 'Per-Meal'}
                variant={messMode === 'fixed' ? 'fixed' : 'per_meal'}
              />
            </div>

            <div className="text-2xl sm:text-3xl font-semibold text-emerald-700 font-mono tabular-nums">
              {formatINR(messExpense, messExpense % 1 !== 0)}
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 space-y-1.5 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span>Breakfast</span>
                <span className="font-mono font-medium text-neutral-900 tabular-nums">
                  {formatINR(breakfastTotal, breakfastTotal % 1 !== 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Dinner</span>
                <span className="font-mono font-medium text-neutral-900 tabular-nums">
                  {formatINR(dinnerTotal, dinnerTotal % 1 !== 0)}
                </span>
              </div>
            </div>
          </div>

          {/* 2. Outside Spending Total Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-neutral-900">2. Outside Spending</h3>
                  <p className="text-xs text-neutral-500">Snacks, street food &amp; deliveries</p>
                </div>
              </div>
              <span className="text-[11px] font-mono text-neutral-500 tabular-nums">{effectivePeriod}</span>
            </div>

            <div className="text-2xl sm:text-3xl font-semibold text-neutral-900 font-mono tabular-nums">
              {formatINR(outsideExpense, outsideExpense % 1 !== 0)}
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 space-y-1.5 text-xs text-neutral-600">
              <div className="flex justify-between">
                <span>Mess + Outside</span>
                <span className="font-mono font-medium text-neutral-900 tabular-nums">
                  {formatINR(messPlusOutsideTotal, messPlusOutsideTotal % 1 !== 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Tracking</span>
                <span className="text-neutral-900 font-medium">Daily living log</span>
              </div>
            </div>
          </div>

          {/* 3. Admin-Only Confidential Room Fee, Combined Spend & Monthly Budget */}
          {isAdmin ? (
            <>
              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-700 flex items-center justify-center shrink-0">
                      <Home className="w-4 h-4" strokeWidth={1.5} />
                    </div>
                    <div>
                      <h3 className="text-sm font-medium text-neutral-900">3. Hostel Room Fee</h3>
                      <p className="text-xs text-neutral-500">Separate monthly accommodation</p>
                    </div>
                  </div>
                  <StatusBadge
                    status={hostelStatus}
                    variant={
                      hostelStatus === 'paid'
                        ? 'paid'
                        : hostelStatus === 'waived'
                        ? 'waived'
                        : 'pending'
                    }
                  />
                </div>

                <div className="text-2xl sm:text-3xl font-semibold text-neutral-900 font-mono tabular-nums">
                  {formatINR(hostelFee)}
                </div>

                <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 space-y-1.5 text-xs text-neutral-600">
                  <div className="flex justify-between">
                    <span>Baseline Rate</span>
                    <span className="font-mono font-medium text-neutral-900 tabular-nums">₹2,600 / mo</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Ledger</span>
                    <span className="text-neutral-900 font-medium">Independent from Mess</span>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-neutral-50 border border-neutral-300 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">4. All Expenses Combined</span>
                  <Wallet className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                </div>
                <div className="text-2xl font-semibold text-neutral-900 font-mono tabular-nums">
                  {formatINR(totalRecognized, totalRecognized % 1 !== 0)}
                </div>
                <div className="text-[11px] text-neutral-500">
                  Room ({formatINR(hostelFee)}) + Mess ({formatINR(messExpense, messExpense % 1 !== 0)}) + Outside ({formatINR(outsideExpense, outsideExpense % 1 !== 0)})
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">5. Monthly Budget Target</span>
                  <PiggyBank className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
                </div>
                <div className="text-2xl font-semibold text-neutral-900 font-mono tabular-nums">
                  {formatINR(budget)}
                </div>
                <div className="text-[11px] text-neutral-500 tabular-nums">
                  {budget > 0
                    ? `Remaining: ${formatINR(remainingBudget, remainingBudget % 1 !== 0)}`
                    : 'No budget ceiling set'}
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">6. Average Daily Spend</span>
                  <TrendingUp className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
                </div>
                <div className="text-2xl font-semibold text-neutral-900 font-mono tabular-nums">
                  {formatINR(averageDaily, averageDaily % 1 !== 0)}
                </div>
                <div className="text-[11px] text-neutral-500 tabular-nums">
                  {highestDay
                    ? `Peak: ${highestDay.date} (${formatINR(highestDay.amountPaise / 100, (highestDay.amountPaise / 100) % 1 !== 0)})`
                    : 'No peak day yet'}
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 sm:p-5 rounded-2xl bg-neutral-50 border border-neutral-300 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">3. Mess + Outside Total</span>
                  <Wallet className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                </div>
                <div className="text-2xl sm:text-3xl font-semibold text-neutral-900 font-mono tabular-nums">
                  {formatINR(messPlusOutsideTotal, messPlusOutsideTotal % 1 !== 0)}
                </div>
                <div className="text-[11px] text-neutral-500">
                  Mess ({formatINR(messExpense, messExpense % 1 !== 0)}) + Outside ({formatINR(outsideExpense, outsideExpense % 1 !== 0)})
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">4. Average Daily Spend</span>
                  <TrendingUp className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
                </div>
                <div className="text-2xl font-semibold text-neutral-900 font-mono tabular-nums">
                  {formatINR(averageDaily, averageDaily % 1 !== 0)}
                </div>
                <div className="text-[11px] text-neutral-500 tabular-nums">
                  {highestDay
                    ? `Peak: ${highestDay.date} (${formatINR(highestDay.amountPaise / 100, (highestDay.amountPaise / 100) % 1 !== 0)})`
                    : 'No peak day yet'}
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-600">Private Ledgers</span>
                  <Lock className="w-4 h-4 text-neutral-500" strokeWidth={1.5} />
                </div>
                <div className="text-sm font-medium text-neutral-900">
                  Room Fees, Payments &amp; Budgets
                </div>
                <div className="text-[11px] text-neutral-500">
                  Hidden from public view. Sign in as Admin to access room rent, student dues, and reports.
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* Bottom Row: Quick Navigation & Access Info */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 p-4 sm:p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-semibold text-neutral-900">Quick Actions</h2>
            <span className="text-xs text-neutral-500">Navigation</span>
          </div>

          <div className="space-y-2">
            {quickActions.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between px-3.5 sm:px-4 py-3 rounded-xl border border-neutral-200 bg-neutral-50/70 hover:bg-neutral-100 transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="w-5 flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <span className="text-sm font-medium text-neutral-900 truncate">{item.label}</span>
                </span>
                <span className="flex items-center gap-2 text-xs text-neutral-500 shrink-0">
                  <span className="hidden sm:inline">{item.meta}</span>
                  <ChevronRight className="w-4 h-4 text-neutral-400" strokeWidth={1.5} />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 p-4 sm:p-6 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <ShieldCheck className="w-4 h-4" strokeWidth={1.5} />
              <span>{isAdmin ? 'Admin Session Active' : 'Read-only Current Month View'}</span>
            </div>
            <h2 className="text-base font-semibold text-neutral-900">
              Complete Totals, Admin-Only Editing
            </h2>
            <p className="text-xs text-neutral-600 leading-relaxed">
              {isAdmin
                ? 'Signed in as Admin. You can edit hostel mess meals, room fees, outside expenses, and export CSV/PDF reports.'
                : 'Normal users view current-month totals in read-only mode. Only verified Admin accounts can add or edit records or open Reports.'}
            </p>
          </div>

          <div className="pt-1 flex flex-wrap gap-2.5">
            {isAdmin ? (
              <>
                <Link to="/admin">
                  <Button variant="primary" size="sm">
                    Admin Console
                  </Button>
                </Link>
                <Link to="/reports">
                  <Button variant="outline" size="sm">
                    Monthly Reports
                  </Button>
                </Link>
              </>
            ) : (
              <Link to="/admin/login">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft={<Lock className="w-3.5 h-3.5 text-neutral-600" strokeWidth={1.5} />}
                >
                  Admin Login
                </Button>
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
