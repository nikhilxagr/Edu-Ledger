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
  Lock,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { MonthSelector } from '../components/ui/MonthSelector';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useDemoData } from '../context/DemoDataContext';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { formatINR } from '../utils/currency';

interface LandingOverviewResponse {
  success: boolean;
  data?: {
    kpis?: {
      hostelAccommodationChargesPaise: number;
      messExpenditurePaise: number;
      outsideSpendingPaise: number;
      totalRecognizedExpenditurePaise: number;
    };
    paymentLedger?: {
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
  const { activePeriod, currentSummary, activeMealRecords, periodConfigs } = useDemoData();
  const { isAdmin } = useAuth();
  const [liveData, setLiveData] = useState<LandingOverviewResponse['data'] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void apiClient
      .get<LandingOverviewResponse>('/public/overview', { params: { period: activePeriod } })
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
  }, [activePeriod]);

  const kpis = liveData?.kpis;
  const hostelFee = kpis
    ? kpis.hostelAccommodationChargesPaise / 100
    : currentSummary.hostelAccommodationFee;
  const messExpense = kpis ? kpis.messExpenditurePaise / 100 : currentSummary.totalMessExpense;
  const outsideExpense = kpis
    ? kpis.outsideSpendingPaise / 100
    : currentSummary.totalOutsideExpense;
  const totalExpense = kpis
    ? kpis.totalRecognizedExpenditurePaise / 100
    : currentSummary.totalExpense;

  const fallbackConfig = periodConfigs[activePeriod];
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
      meta: 'Breakfast & dinner log',
      to: '/calendar',
      icon: <CalendarDays className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
    },
    {
      label: 'Expense Overview',
      meta: 'Day-wise breakdown',
      to: '/dashboard',
      icon: <LayoutDashboard className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
    },
    {
      label: 'Monthly Reports',
      meta: 'Statement & exports',
      to: '/reports',
      icon: <FileText className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
    },
    {
      label: 'Payments',
      meta: 'Paid & due status',
      to: '/payments',
      icon: <CreditCard className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />,
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Hero & Period Snapshot Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch pt-2 sm:pt-4">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5 py-2">
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-semibold text-neutral-900 tracking-tight leading-tight">
              Student Hostel &amp; Mess Ledger
            </h1>
            <p className="text-sm sm:text-base text-neutral-600 max-w-xl leading-relaxed">
              Track monthly hostel room fees, daily breakfast and dinner mess meals, and outside living expenses in INR.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <Link to="/dashboard">
              <Button
                variant="primary"
                size="md"
                iconRight={<ArrowRight className="w-4 h-4" strokeWidth={1.5} />}
              >
                View Expense Overview
              </Button>
            </Link>
            <Link to="/reports">
              <Button variant="outline" size="md">
                Monthly Reports
              </Button>
            </Link>
          </div>
        </div>

        {/* Live Month Snapshot Card */}
        <div className="lg:col-span-5 rounded-2xl bg-white border border-neutral-200 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <span className="text-xs font-medium text-neutral-500 block">
                Total Month Spend
              </span>
              <div className="text-3xl font-semibold text-neutral-900 font-mono tabular-nums mt-1">
                {formatINR(totalExpense)}
              </div>
            </div>
            <MonthSelector showPublicationBadge={false} />
          </div>

          <div className="border-t border-neutral-200 pt-4 space-y-2 text-xs">
            <div className="flex items-center justify-between text-neutral-600">
              <span>Hostel Room Fee</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatINR(hostelFee)}
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-600">
              <span>Hostel Mess Dining</span>
              <span className="font-mono font-medium text-emerald-700 tabular-nums">
                {formatINR(messExpense)}
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-600">
              <span>Outside Spending</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatINR(outsideExpense)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Separate Totals: Hostel Room Fee Card & Hostel Mess Card */}
      <section aria-label="Hostel Room and Mess Totals" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-neutral-500">
            Hostel &amp; Dining Totals · {activePeriod}
          </h2>
          <span className="text-xs font-mono text-neutral-500 tabular-nums">Currency: INR (₹)</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Hostel Room Fee */}
          <div className="p-6 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-700 flex items-center justify-center shrink-0">
                  <Home className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-neutral-600">Hostel Room Fee</h3>
                  <p className="text-xs text-neutral-500">Monthly accommodation charge</p>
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

            <div className="text-3xl font-semibold text-neutral-900 font-mono tabular-nums">
              {formatINR(hostelFee)}
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-2 text-xs text-neutral-600">
              <div className="flex items-center justify-between">
                <span>Default Baseline Rate</span>
                <span className="font-mono font-medium text-neutral-900 tabular-nums">₹2,600 / mo</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Ledger Separation</span>
                <span className="text-neutral-900 font-medium">Independent from Mess</span>
              </div>
            </div>

            <Link
              to={isAdmin ? '/admin/hostel-fees' : '/payments'}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900 hover:text-neutral-600 transition-colors"
            >
              <span>{isAdmin ? 'Manage Hostel Room Fees' : 'View Room Payment Status'}</span>
              <ChevronRight className="w-4 h-4 text-neutral-500" strokeWidth={1.5} />
            </Link>
          </div>

          {/* Card 2: Hostel Mess Total */}
          <div className="p-6 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-700 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="text-sm font-medium text-neutral-600">Hostel Mess Total</h3>
                  <p className="text-xs text-neutral-500">Breakfast, dinner &amp; shared plates</p>
                </div>
              </div>
              <StatusBadge
                status={messMode === 'fixed' ? 'Fixed Monthly' : 'Per-Meal'}
                variant={messMode === 'fixed' ? 'fixed' : 'per_meal'}
              />
            </div>

            <div className="text-3xl font-semibold text-emerald-700 font-mono tabular-nums">
              {formatINR(messExpense)}
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 space-y-2 text-xs text-neutral-600">
              <div className="flex items-center justify-between">
                <span>
                  Breakfast (Morning){breakfastCount > 0 ? ` · ${breakfastCount}` : ''}
                </span>
                <span className="font-mono font-medium text-neutral-900 tabular-nums">
                  {formatINR(breakfastTotal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Dinner{dinnerCount > 0 ? ` · ${dinnerCount}` : ''}</span>
                <span className="font-mono font-medium text-neutral-900 tabular-nums">
                  {formatINR(dinnerTotal)}
                </span>
              </div>
            </div>

            <Link
              to="/calendar"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-900 hover:text-neutral-600 transition-colors"
            >
              <span>Open Meal Calendar</span>
              <ChevronRight className="w-4 h-4 text-neutral-500" strokeWidth={1.5} />
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom Row: Quick Actions & Outside Expenses / Access */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Quick Actions List */}
        <div className="lg:col-span-7 p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900">Quick Actions</h2>
            <span className="text-xs text-neutral-500">Navigation</span>
          </div>

          <div className="space-y-2">
            {quickActions.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center justify-between px-4 py-3 rounded-xl border border-neutral-200 bg-neutral-50/70 hover:bg-neutral-100 transition-colors"
              >
                <span className="flex items-center gap-3">
                  <span className="w-5 flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <span className="text-sm font-medium text-neutral-900">{item.label}</span>
                </span>
                <span className="flex items-center gap-2 text-xs text-neutral-500">
                  <span className="hidden sm:inline">{item.meta}</span>
                  <ChevronRight className="w-4 h-4 text-neutral-400" strokeWidth={1.5} />
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Outside Living & Admin Control */}
        <div className="lg:col-span-5 p-6 rounded-2xl bg-white border border-neutral-200 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 border border-neutral-200 text-neutral-700 flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <div>
                  <h2 className="text-sm font-medium text-neutral-600">Outside Spending</h2>
                  <p className="text-xs text-neutral-500">Snacks, street food &amp; deliveries</p>
                </div>
              </div>
              <span className="text-xs font-mono text-neutral-500 tabular-nums">
                {activePeriod}
              </span>
            </div>

            <div className="text-2xl font-semibold text-neutral-900 font-mono tabular-nums">
              {formatINR(outsideExpense)}
            </div>

            <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-4 flex items-start gap-3 text-xs text-neutral-600">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.5} />
              <p className="leading-relaxed">
                Public visitors view read-only day-wise summaries. Only verified Admin accounts can edit entries or export CSV and PDF reports.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to="/dashboard">
              <Button variant="primary" size="sm">
                Open User Overview
              </Button>
            </Link>
            {isAdmin ? (
              <Link to="/admin">
                <Button variant="outline" size="sm">
                  Admin Console
                </Button>
              </Link>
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
