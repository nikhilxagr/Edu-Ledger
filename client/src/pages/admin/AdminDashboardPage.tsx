import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
  PlusCircle,
  FileCheck2,
  History,
  ArrowRight,
  TrendingUp,
  Calendar,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { MonthSelector } from '../../components/ui/MonthSelector';
import { DailyExpenseTrendChart } from '../../components/charts/DailyExpenseTrendChart';
import { ExpenseDistributionDonutChart } from '../../components/charts/ExpenseDistributionDonutChart';
import { CategoryBreakdownBarChart } from '../../components/charts/CategoryBreakdownBarChart';
import { MonthOverMonthComparisonChart } from '../../components/charts/MonthOverMonthComparisonChart';
import { formatINR } from '../../utils/currency';
import { apiClient } from '../../services/apiClient';
import { UnifiedFinanceCard } from '../../components/admin/UnifiedFinanceCard';

interface ApiAnalyticsData {
  billingPeriod: string;
  isPublished: boolean;
  publishedAt?: string;
  kpis: {
    hostelAccommodationChargesPaise: number;
    messExpenditurePaise: number;
    outsideSpendingPaise: number;
    totalRecognizedExpenditurePaise: number;
    monthlyBudgetPaise: number;
    remainingBudgetPaise: number | null;
    budgetUtilizationPct: number;
    isOverBudget: boolean;
    averageDailySpending: {
      amountPaise: number;
      daysElapsed: number;
      daysInMonth: number;
      explanation: string;
    };
    highestSpendingDay: {
      date: string;
      amountPaise: number;
      breakdown: {
        hostelPaise: number;
        messPaise: number;
        outsidePaise: number;
      };
    } | null;
  };
  paymentLedger: {
    totalChargedPaise: number;
    totalPaidPaise: number;
    totalOutstandingPaise: number;
    hostel: {
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
      status: string;
      paidDate?: string;
      receiptReference?: string;
    };
    mess: {
      mode: 'fixed' | 'per_meal';
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
      status?: string;
    };
    outside: {
      chargedPaise: number;
      paidPaise: number;
      outstandingPaise: number;
    };
  };
  charts: {
    dailyTrend: Array<{
      date: string;
      day: number;
      hostelPaise: number;
      messPaise: number;
      outsidePaise: number;
      totalPaise: number;
      cumulativePaise: number;
    }>;
    weeklySummary: Array<{
      weekNumber: number;
      label: string;
      startDate: string;
      endDate: string;
      totalPaise: number;
    }>;
    costCenterBreakdown: {
      hostelPaise: number;
      messPaise: number;
      outsidePaise: number;
    };
    outsideCategoryBreakdown: Array<{
      category: string;
      name: string;
      amountPaise: number;
      percentage: number;
      count: number;
    }>;
    categoryBudgetProgress: Array<{
      category: string;
      limitPaise: number;
      actualPaise: number;
      remainingPaise: number;
      utilizationPct: number;
      status: 'under_budget' | 'warning' | 'exceeded';
    }>;
    momComparison: {
      previousPeriod: string;
      hasPreviousData: boolean;
      currentTotalPaise: number;
      previousTotalPaise: number;
      absoluteChangePaise: number;
      percentageChange: number | null;
    };
  };
  insights: string[];
}

export const AdminDashboardPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    dailySpendingTrend,
    auditLogs,
    togglePublishReport,
  } = useDemoData();

  const [analytics, setAnalytics] = useState<ApiAnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<{ success: boolean; data: ApiAnalyticsData }>(
        '/admin/analytics/dashboard',
        { params: { period: activePeriod } }
      );
      if (res.success && res.data) {
        setAnalytics(res.data);
      }
    } catch {
      // Graceful offline fallback: keep local demo context state
    } finally {
      setLoading(false);
    }
  }, [activePeriod]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleTogglePublish = async () => {
    const nextPublishedState = analytics ? !analytics.isPublished : !currentSummary.isPublished;
    setPublishing(true);
    setFeedback(null);

    try {
      await apiClient.post('/admin/analytics/publish', {
        billingPeriod: activePeriod,
        publish: nextPublishedState,
      });
      setFeedback({
        type: 'success',
        message: `Report for ${activePeriod} ${nextPublishedState ? 'published to public dashboard' : 'reverted to draft mode'}.`,
      });
      await fetchAnalytics();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Failed to toggle publication status on server.',
      });
    } finally {
      togglePublishReport(activePeriod, nextPublishedState);
      setPublishing(false);
    }
  };

  // KPI source mapping (backend data takes precedence, fallback to demo context)
  const isPublished = analytics ? analytics.isPublished : currentSummary.isPublished;
  const hostelFee = analytics ? analytics.kpis.hostelAccommodationChargesPaise / 100 : currentSummary.hostelAccommodationFee;
  const messExpense = analytics ? analytics.kpis.messExpenditurePaise / 100 : currentSummary.totalMessExpense;
  const outsideExpense = analytics ? analytics.kpis.outsideSpendingPaise / 100 : currentSummary.totalOutsideExpense;
  const totalExpense = analytics ? analytics.kpis.totalRecognizedExpenditurePaise / 100 : currentSummary.totalExpense;
  const budget = analytics ? analytics.kpis.monthlyBudgetPaise / 100 : currentSummary.totalBudget;
  const remaining = analytics && analytics.kpis.remainingBudgetPaise !== null ? analytics.kpis.remainingBudgetPaise / 100 : currentSummary.remainingBudget;
  const utilization = analytics ? analytics.kpis.budgetUtilizationPct : currentSummary.budgetUtilizationPct;
  const isOverBudget = analytics ? analytics.kpis.isOverBudget : currentSummary.remainingBudget < 0;

  const averageDaily = analytics ? analytics.kpis.averageDailySpending.amountPaise / 100 : Math.round(totalExpense / 30);
  const averageDailySubtitle = analytics ? analytics.kpis.averageDailySpending.explanation : `Across active days in ${activePeriod}`;

  const highestDay = analytics?.kpis.highestSpendingDay;
  const highestDayAmount = highestDay ? highestDay.amountPaise / 100 : 0;
  const highestDaySubtitle = highestDay ? `${highestDay.date} (Room ₹${highestDay.breakdown.hostelPaise / 100}, Mess ₹${highestDay.breakdown.messPaise / 100}, Out ₹${highestDay.breakdown.outsidePaise / 100})` : 'No recognized expenditures';

  // Chart data formatting
  const dailyChartData = analytics
    ? analytics.charts.dailyTrend.map((d) => ({
        date: d.date,
        hostel: d.hostelPaise / 100,
        mess: d.messPaise / 100,
        outside: d.outsidePaise / 100,
        total: d.totalPaise / 100,
      }))
    : dailySpendingTrend;

  const outsideBarChartData = analytics
    ? analytics.charts.outsideCategoryBreakdown.map((c) => ({
        category: c.category,
        label: c.name,
        amount: c.amountPaise / 100,
        percentage: c.percentage,
      }))
    : [];

  const momData = analytics && analytics.charts.momComparison.hasPreviousData
    ? [
        {
          metric: 'Total Net Expenditure',
          current: analytics.charts.momComparison.currentTotalPaise / 100,
          previous: analytics.charts.momComparison.previousTotalPaise / 100,
          diff: analytics.charts.momComparison.absoluteChangePaise / 100,
          diffPct: analytics.charts.momComparison.percentageChange || 0,
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <PageHeader
        title="Administrative Overview & Financial Analytics"
        description={`Authoritative ledger & analytics for ${activePeriod} · Default Room Baseline ₹2,600 · Currency: INR (₹)`}
        badge={
          <StatusBadge
            status={isPublished ? 'Published Report' : 'Draft Cycle'}
            variant={isPublished ? 'published' : 'draft'}
          />
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <MonthSelector />
            <Button
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchAnalytics}
            >
              Refresh
            </Button>
            <Link to="/admin/expenses">
              <Button variant="primary" size="sm" iconLeft={<PlusCircle className="w-4 h-4" />}>
                Record Expense
              </Button>
            </Link>
            <Button
              variant={isPublished ? 'outline' : 'secondary'}
              size="sm"
              iconLeft={<FileCheck2 className="w-4 h-4 text-emerald-400" />}
              onClick={handleTogglePublish}
              disabled={publishing}
            >
              {publishing ? 'Processing...' : isPublished ? 'Unpublish' : 'Publish Report'}
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs border shadow-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Over-budget Alert if Exceeded */}
      <UnifiedFinanceCard billingPeriod={activePeriod} />
      {isOverBudget && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-800 shadow-sm">
          <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <strong className="text-rose-900 block text-sm font-bold">Monthly Budget Ceilings Exceeded!</strong>
            <p className="text-rose-700 text-xs mt-0.5">
              Net expenditure ({formatINR(totalExpense)}) has exceeded the established budget ceiling of {formatINR(budget)} by {formatINR(Math.abs(remaining))}.
            </p>
          </div>
        </div>
      )}

      {/* Scalable Domain Operations Launchpad (Decoupled Data-Entry Hub) */}
      <section aria-label="Domain Operations Launchpad" className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-slate-700" />
              Modular Domain Operations &amp; Data Entry
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily food logging, outside expenses, and fee editing are isolated into dedicated routes for high performance and scalability.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 w-fit">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Decoupled Architecture
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Domain 1: Hostel Food & Daily Mess */}
          <div className="bg-white rounded-2xl border border-neutral-200 p-5 hover:border-neutral-300 transition-colors flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 flex items-center justify-center">
                  <UtensilsCrossed className="w-5 h-5" strokeWidth={1.5} />
                </div>
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200">
                  Daily Food
                </span>
              </div>
              <h3 className="text-sm font-semibold text-neutral-900 group-hover:text-neutral-700 transition-colors">
                Hostel Food &amp; Meals
              </h3>
              <p className="text-xs text-neutral-500 mt-1 line-clamp-2">
                Log and edit daily breakfast (₹50) and dinner (₹70) with sharing presets, voice entry, and date pickers.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 font-mono">
                {formatINR(analytics?.kpis.messExpenditurePaise || 0)}
              </span>
              <Link
                to="/admin/mess"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-slate-600 transition-colors group-hover:translate-x-0.5"
              >
                Manage Meals <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Domain 2: Outside Food & Spending */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200/70 text-purple-600 flex items-center justify-center shadow-xs">
                  <Receipt className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-100/70 text-purple-800">
                  External Food
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-slate-700 transition-colors">
                Outside Food &amp; Expenses
              </h3>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                Record and modify outside snacks, street food, groceries, books, and miscellaneous daily payments.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 font-mono">
                {formatINR(analytics?.kpis.outsideSpendingPaise || 0)}
              </span>
              <Link
                to="/admin/expenses"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-slate-600 transition-colors group-hover:translate-x-0.5"
              >
                Manage Spending <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Domain 3: Hostel Accommodation */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200/70 text-blue-600 flex items-center justify-center shadow-xs">
                  <Home className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-100/70 text-blue-800">
                  Fixed Rent
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-slate-700 transition-colors">
                Hostel Accommodation
              </h3>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                Fixed monthly room rent ledger (₹2,600/mo), payment status tracking, receipts, and waiver handling.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 font-mono">
                {formatINR(hostelFee)}
              </span>
              <Link
                to="/admin/hostel-fees"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-slate-600 transition-colors group-hover:translate-x-0.5"
              >
                Manage Fees <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          {/* Domain 4: Budgets & Spending Ceilings */}
          <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center shadow-xs">
                  <PieChart className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100/70 text-emerald-800">
                  Governance
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 group-hover:text-slate-700 transition-colors">
                Budgets &amp; Limits
              </h3>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                Set monthly spending targets, track category limits, and enforce budget overrun protection.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 font-mono">
                {formatINR(budget)}
              </span>
              <Link
                to="/admin/budgets"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-slate-600 transition-colors group-hover:translate-x-0.5"
              >
                Configure <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 9 Core KPI Cards Grid */}
      <section aria-label="Financial KPI Cards" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Key Financial Indicators (KPIs) &bull; {activePeriod}
          </h2>
          <span className="text-[11px] text-slate-500 font-mono">9 Verified Metrics</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 gap-4">
          {/* KPI 1: Hostel Accommodation Charges */}
          <StatCard
            title="1. Hostel Accommodation Charges"
            amount={hostelFee}
            subtitle="Default baseline ₹2,600/mo (Independent ledger)"
            icon={<Home className="w-4 h-4" />}
            statusBadge={{
              text: analytics ? analytics.paymentLedger.hostel.status : currentSummary.hostelFeeStatus,
              variant: analytics ? (analytics.paymentLedger.hostel.status as any) : currentSummary.hostelFeeStatus,
            }}
          />

          {/* KPI 2: Mess Expenditure */}
          <StatCard
            title="2. Mess Dining Charges"
            amount={messExpense}
            subtitle={
              analytics?.paymentLedger.mess.mode === 'fixed'
                ? 'Fixed Monthly Fee (No meal dups)'
                : 'Per-Meal Dynamic Attendance'
            }
            icon={<UtensilsCrossed className="w-4 h-4" />}
            iconBgColor="bg-emerald-50 text-emerald-700 border border-emerald-200"
            statusBadge={{
              text: analytics ? `${analytics.paymentLedger.mess.mode.toUpperCase()} PLAN` : 'FIXED PLAN',
              variant: analytics ? (analytics.paymentLedger.mess.mode as any) : 'fixed',
            }}
          />

          {/* KPI 3: Outside Spending */}
          <StatCard
            title="3. Outside Spending"
            amount={outsideExpense}
            subtitle="Restaurants, street food, delivery & groceries"
            icon={<Receipt className="w-4 h-4" />}
            iconBgColor="bg-amber-50 text-amber-700 border border-amber-200"
          />

          {/* KPI 4: Total Recognized Expenditure */}
          <StatCard
            title="4. Total Recognized Expenditure"
            amount={totalExpense}
            subtitle="Accommodation + Mess + Outside Living"
            icon={<Wallet className="w-4 h-4" />}
            highlight
          />

          {/* KPI 5: Monthly Budget */}
          <StatCard
            title="5. Configured Monthly Budget"
            amount={budget}
            subtitle={`Target limit ceiling for ${activePeriod}`}
            icon={<PieChart className="w-4 h-4" />}
          />

          {/* KPI 6: Remaining Budget */}
          <StatCard
            title="6. Remaining Budget Buffer"
            amount={remaining}
            subtitle={remaining < 0 ? 'Budget exceeded' : 'Remaining spending capacity'}
            icon={<PieChart className="w-4 h-4" />}
            alert={isOverBudget}
          />

          {/* KPI 7: Budget Utilization */}
          <div className="p-5 rounded-2xl bg-white/95 border border-slate-200 shadow-sm shadow-slate-200/40 hover:shadow-md hover:border-slate-300 transition-all duration-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">7. Budget Utilization</span>
              <span className={`text-xs font-bold font-mono px-2 py-0.5 rounded ${isOverBudget ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-slate-100 text-slate-800 border border-slate-200'}`}>
                {utilization}%
              </span>
            </div>
            <div className="text-2xl font-black text-slate-950 font-mono">
              {utilization}%
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isOverBudget ? 'bg-rose-500' : utilization >= 80 ? 'bg-amber-500' : 'bg-slate-900'}`}
                style={{ width: `${Math.min(utilization, 100)}%` }}
              />
            </div>
            <span className="text-xs text-slate-500 block font-medium truncate">
              {budget > 0 ? `${formatINR(totalExpense)} of ${formatINR(budget)} limit` : 'No budget set'}
            </span>
          </div>

          {/* KPI 8: Average Daily Spending */}
          <StatCard
            title="8. Average Daily Spend"
            amount={averageDaily}
            subtitle={averageDailySubtitle}
            icon={<TrendingUp className="w-4 h-4" />}
          />

          {/* KPI 9: Highest Spending Day */}
          <StatCard
            title="9. Highest Spending Day"
            amount={highestDayAmount}
            subtitle={highestDaySubtitle}
            icon={<Calendar className="w-4 h-4" />}
          />
        </div>
      </section>

      {/* Payment Tracking & Status Ledger */}
      {analytics && (
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm shadow-slate-200/40 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Payment Tracking & Settlement Ledger
              </h2>
              <p className="text-[11px] text-slate-500">
                Payments settle liabilities without duplicating recognized expenditure
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
              <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
              <span className="font-semibold">Zero Double-Counting Enforced</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 shadow-2xs">
              <span className="text-slate-500 block text-[11px] font-semibold uppercase tracking-wider mb-1">Total Charged</span>
              <span className="text-base font-black text-slate-900 font-mono">
                {formatINR(analytics.paymentLedger.totalChargedPaise / 100)}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/80 shadow-2xs">
              <span className="text-emerald-700 block text-[11px] font-semibold uppercase tracking-wider mb-1">Total Settled / Paid</span>
              <span className="text-base font-black text-emerald-700 font-mono">
                {formatINR(analytics.paymentLedger.totalPaidPaise / 100)}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/80 shadow-2xs">
              <span className="text-amber-700 block text-[11px] font-semibold uppercase tracking-wider mb-1">Outstanding Balance</span>
              <span className={`text-base font-black font-mono ${analytics.paymentLedger.totalOutstandingPaise > 0 ? 'text-amber-700' : 'text-slate-500'}`}>
                {formatINR(analytics.paymentLedger.totalOutstandingPaise / 100)}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80 shadow-2xs">
              <span className="text-indigo-700 block text-[11px] font-semibold uppercase tracking-wider mb-1">Recognized Net Expense</span>
              <span className="text-base font-black text-slate-950 font-mono">
                {formatINR(analytics.kpis.totalRecognizedExpenditurePaise / 100)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Deterministic Spending Observations */}
      {analytics && analytics.insights.length > 0 && (
        <div className="p-5 rounded-2xl bg-indigo-50/70 border border-indigo-200/90 space-y-3 shadow-sm shadow-indigo-100/40">
          <div className="flex items-center gap-2 text-indigo-900">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-900">
              Transparent Financial Observations &bull; {activePeriod}
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {analytics.insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-indigo-600 font-bold">&bull;</span>
                <span className="leading-relaxed">{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Visualizations Grid: Trend & Cost Centers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Daily Expenditure Run-Rate
              </h2>
              <p className="text-xs text-slate-500">
                Daily cumulative burn including Day 1 room allotment fee
              </p>
            </div>
            <span className="text-xs font-mono text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 font-semibold">
              {activePeriod}
            </span>
          </div>

          <DailyExpenseTrendChart data={dailyChartData} />
        </div>

        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Cost Center Allocation
            </h2>
            <p className="text-xs text-slate-500">
              Accommodation vs Mess vs Outside Spending
            </p>
          </div>

          <ExpenseDistributionDonutChart
            hostelFee={hostelFee}
            messExpense={messExpense}
            outsideExpense={outsideExpense}
          />
        </div>
      </div>

      {/* Outside Spending Category Breakdown & MoM Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Outside Spending Breakdown by Category
              </h2>
              <p className="text-xs text-slate-500">
                Street food, online deliveries, groceries, chai & snacks
              </p>
            </div>
            <span className="text-xs font-mono text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              {formatINR(outsideExpense)}
            </span>
          </div>

          <CategoryBreakdownBarChart data={outsideBarChartData} />
        </div>

        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Month-over-Month Comparison
              </h2>
              <p className="text-xs text-slate-500">
                Comparing {activePeriod} against previous billing cycle
              </p>
            </div>
            {analytics?.charts.momComparison.hasPreviousData && (
              <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${analytics.charts.momComparison.percentageChange && analytics.charts.momComparison.percentageChange > 0 ? 'bg-rose-100 text-rose-700 border border-rose-200' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'}`}>
                {analytics.charts.momComparison.percentageChange && analytics.charts.momComparison.percentageChange > 0 ? `+${analytics.charts.momComparison.percentageChange}%` : `${analytics.charts.momComparison.percentageChange}%`}
              </span>
            )}
          </div>

          {momData.length > 0 ? (
            <MonthOverMonthComparisonChart
              data={momData}
              currentPeriodName={activePeriod}
              previousPeriodName={analytics?.charts.momComparison.previousPeriod || 'Previous'}
            />
          ) : (
            <div className="h-48 flex flex-col items-center justify-center text-center p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 space-y-1">
              <span className="text-xs font-semibold text-slate-800">Previous Cycle Data Unavailable</span>
              <p className="text-[11px] text-slate-500 max-w-xs">
                No archived financial records were found for the preceding cycle ({analytics?.charts.momComparison.previousPeriod}). Comparison will populate automatically once records exist.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Category-Level Budget Progress (if configured) */}
      {analytics && analytics.charts.categoryBudgetProgress.length > 0 && (
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Category Spending vs Established Limits
              </h2>
              <p className="text-xs text-slate-500">
                Specific threshold variances configured under Budget Management
              </p>
            </div>
            <Link to="/admin/budgets" className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold hover:underline">
              Adjust limits &rarr;
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {analytics.charts.categoryBudgetProgress.map((cp, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">{cp.category}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${cp.status === 'exceeded' ? 'bg-rose-100 text-rose-700 border border-rose-200' : cp.status === 'warning' ? 'bg-amber-100 text-amber-700 border border-amber-200' : 'bg-emerald-100 text-emerald-700 border border-emerald-200'}`}>
                    {cp.status === 'exceeded' ? 'EXCEEDED' : cp.status === 'warning' ? 'HIGH' : 'ON TRACK'}
                  </span>
                </div>
                <div className="flex items-baseline justify-between text-slate-500 font-mono">
                  <span>Actual: <strong className="text-slate-900">{formatINR(cp.actualPaise / 100)}</strong></span>
                  <span>Limit: {formatINR(cp.limitPaise / 100)}</span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full ${cp.status === 'exceeded' ? 'bg-rose-500' : cp.status === 'warning' ? 'bg-amber-500' : 'bg-indigo-600'}`}
                    style={{ width: `${Math.min(cp.utilizationPct, 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Action Hub & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            Administrative Modules
          </h2>
          <div className="space-y-2">
            <Link
              to="/admin/hostel-fees"
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-indigo-400 hover:bg-white flex items-center justify-between transition group shadow-2xs"
            >
              <div className="flex items-center gap-3">
                <Home className="w-4 h-4 text-indigo-600" />
                <div>
                  <span className="text-xs font-bold text-slate-800 block group-hover:text-indigo-600">
                    Hostel Accommodation Fees
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Verify ₹2,600 baseline and payment records
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition" />
            </Link>

            <Link
              to="/admin/mess"
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-emerald-400 hover:bg-white flex items-center justify-between transition group shadow-2xs"
            >
              <div className="flex items-center gap-3">
                <UtensilsCrossed className="w-4 h-4 text-emerald-600" />
                <div>
                  <span className="text-xs font-bold text-slate-800 block group-hover:text-emerald-600">
                    Hostel Mess & Dining
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Toggle mode (Fixed vs Per-Meal) and log meals
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition" />
            </Link>

            <Link
              to="/admin/expenses"
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-amber-400 hover:bg-white flex items-center justify-between transition group shadow-2xs"
            >
              <div className="flex items-center gap-3">
                <Receipt className="w-4 h-4 text-amber-600" />
                <div>
                  <span className="text-xs font-bold text-slate-800 block group-hover:text-amber-600">
                    Outside Spending Tracker
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Add street food, delivery, grocery transactions
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 transition" />
            </Link>

            <Link
              to="/admin/budgets"
              className="p-3 rounded-xl bg-slate-50 border border-slate-200 hover:border-blue-400 hover:bg-white flex items-center justify-between transition group shadow-2xs"
            >
              <div className="flex items-center gap-3">
                <PieChart className="w-4 h-4 text-blue-600" />
                <div>
                  <span className="text-xs font-bold text-slate-800 block group-hover:text-blue-600">
                    Monthly Budget Limits
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Set thresholds & category allocations
                  </span>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition" />
            </Link>
          </div>
        </div>

        {/* Recent Audit Activity */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Recent Audit Trail Activity
              </h2>
              <p className="text-xs text-slate-500">
                Verified administrative mutations and security events
              </p>
            </div>
            <Link to="/admin/audit-logs" className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold hover:underline">
              View all &rarr;
            </Link>
          </div>

          <div className="space-y-3">
            {auditLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3 text-xs shadow-2xs"
              >
                <div className="flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5 border border-indigo-100">
                    <History className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="font-bold text-slate-800">{log.action}</span>
                      <span className="text-[10px] text-slate-500 font-mono">[{log.entityType}]</span>
                    </div>
                    <p className="text-slate-600 text-[11px] leading-relaxed">
                      {log.details}
                    </p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-500 font-mono block">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-[10px] text-indigo-600 font-semibold">{log.performedByName}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
