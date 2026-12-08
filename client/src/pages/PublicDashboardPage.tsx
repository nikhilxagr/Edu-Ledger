import React, { useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  Home,
  UtensilsCrossed,
  Receipt,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Calendar,
  CalendarDays,
  FileSpreadsheet,
  FileText,
  ShieldCheck,
  RefreshCw,
  Coffee,
  Moon,
} from 'lucide-react';
import { useDemoData } from '../context/DemoDataContext';
import { useAuth } from '../context/AuthContext';
import { StatCard } from '../components/ui/StatCard';
import { MonthSelector } from '../components/ui/MonthSelector';
import { Button } from '../components/ui/Button';
import { StatusBadge } from '../components/ui/StatusBadge';
import { DailyExpenseTrendChart } from '../components/charts/DailyExpenseTrendChart';
import { ExpenseDistributionDonutChart } from '../components/charts/ExpenseDistributionDonutChart';
import { CategoryBreakdownBarChart } from '../components/charts/CategoryBreakdownBarChart';
import { MonthOverMonthComparisonChart } from '../components/charts/MonthOverMonthComparisonChart';
import { formatINR } from '../utils/currency';
import { apiClient } from '../services/apiClient';
import { getCurrentMonthIST, getTodayIST } from '../utils/plates';
import { queryKeys } from '../lib/queryClient';
import {
  fetchMealCalendar,
  fetchPublicOverview,
  getInitialMealCalendar,
  getInitialPublicOverview,
} from '../lib/ledgerQueries';

export const PublicDashboardPage: React.FC = () => {
  const {
    activePeriod,
    setActivePeriod,
    currentSummary,
    dailySpendingTrend,
    categoryBreakdown,
    downloadCSV,
    downloadPDF,
  } = useDemoData();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const currentMonth = getCurrentMonthIST();
  const today = getTodayIST();
  const effectivePeriod = isAdmin ? activePeriod : currentMonth;

  useEffect(() => {
    if (!isAdmin && activePeriod !== currentMonth) {
      setActivePeriod(currentMonth);
    }
  }, [isAdmin, activePeriod, currentMonth, setActivePeriod]);

  const cachedOverview = getInitialPublicOverview(effectivePeriod, isAdmin);
  const {
    data: publicData = null,
    isFetching: loading,
    refetch,
  } = useQuery({
    queryKey: queryKeys.publicOverview(effectivePeriod, isAdmin),
    queryFn: () => fetchPublicOverview(effectivePeriod, isAdmin),
    initialData: cachedOverview?.data,
    initialDataUpdatedAt: cachedOverview?.updatedAt,
  });

  // Warm Meal Calendar cache in background so switching tabs is instant
  useEffect(() => {
    const cachedCal = getInitialMealCalendar(effectivePeriod, isAdmin);
    void queryClient.prefetchQuery({
      queryKey: queryKeys.mealCalendar(effectivePeriod, isAdmin),
      queryFn: () => fetchMealCalendar(effectivePeriod, isAdmin),
      ...(cachedCal ? { initialData: cachedCal.data, initialDataUpdatedAt: cachedCal.updatedAt } : {}),
    });
  }, [queryClient, effectivePeriod, isAdmin]);

  useEffect(() => {
    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const id = location.hash.slice(1);
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [location.hash, location.key]);

  const handleExportCsv = async () => {
    if (!isAdmin) {
      navigate('/admin/login');
      return;
    }
    try {
      await apiClient.download(
        `/public/overview/${activePeriod}/csv`,
        `EduLedger-${activePeriod}.csv`
      );
    } catch {
      downloadCSV(activePeriod);
    }
  };

  const handleExportPdf = async () => {
    if (!isAdmin) {
      navigate('/admin/login');
      return;
    }
    try {
      await apiClient.download(
        `/public/overview/${activePeriod}/pdf`,
        `EduLedger-${activePeriod}.pdf`
      );
    } catch {
      downloadPDF(activePeriod);
    }
  };

  const isPeriodPublished = publicData ? publicData.isPublished : currentSummary.isPublished;
  const kpis = publicData?.kpis;
  const totalExpense = kpis ? kpis.totalRecognizedExpenditurePaise / 100 : currentSummary.totalExpense;
  const hostelFee = kpis ? kpis.hostelAccommodationChargesPaise / 100 : currentSummary.hostelAccommodationFee;
  const messExpense = kpis ? kpis.messExpenditurePaise / 100 : currentSummary.totalMessExpense;
  const outsideExpense = kpis ? kpis.outsideSpendingPaise / 100 : currentSummary.totalOutsideExpense;
  const budget = kpis ? kpis.monthlyBudgetPaise / 100 : currentSummary.totalBudget;
  const remaining =
    kpis && kpis.remainingBudgetPaise !== null
      ? kpis.remainingBudgetPaise / 100
      : currentSummary.remainingBudget;
  const utilization = kpis ? kpis.budgetUtilizationPct : currentSummary.budgetUtilizationPct;
  const isOverBudget = kpis ? kpis.isOverBudget : currentSummary.remainingBudget < 0;

  const averageDaily = kpis
    ? kpis.averageDailySpending.amountPaise / 100
    : Math.round((isAdmin ? totalExpense : messExpense + outsideExpense) / 30);
  const averageDailySubtitle = kpis
    ? kpis.averageDailySpending.explanation
    : `Across active days in ${effectivePeriod}`;

  const highestDay = kpis?.highestSpendingDay;
  const highestDayAmount = highestDay ? highestDay.amountPaise / 100 : 0;
  const highestDaySubtitle = highestDay ? `${highestDay.date} peak spend` : 'No expenses recorded';

  const breakfastTotal = publicData?.mealBreakdown ? publicData.mealBreakdown.breakfastPaise / 100 : 0;
  const breakfastCount = publicData?.mealBreakdown ? publicData.mealBreakdown.breakfastCount : 0;
  const dinnerTotal = publicData?.mealBreakdown ? publicData.mealBreakdown.dinnerPaise / 100 : 0;
  const dinnerCount = publicData?.mealBreakdown ? publicData.mealBreakdown.dinnerCount : 0;

  const dailyChartData = useMemo(
    () =>
      publicData?.charts
        ? publicData.charts.dailyTrend.map((d) => ({
            date: d.date,
            hostel: d.hostelPaise / 100,
            mess: d.messPaise / 100,
            outside: d.outsidePaise / 100,
            total: (d.hostelPaise + d.messPaise + d.outsidePaise) / 100,
          }))
        : dailySpendingTrend,
    [publicData?.charts, dailySpendingTrend]
  );

  // Derive week-wise breakdown cleanly from API weeklySummary or dailyChartData
  const weeklyRows = useMemo(() => {
    const apiWeeks = publicData?.charts?.weeklySummary;
    if (apiWeeks && apiWeeks.length > 0) {
      return apiWeeks.map((w) => {
        const startDay = Number(w.startDate.slice(-2));
        const endDay = Number(w.endDate.slice(-2));
        let mess = (w.messPaise ?? 0) / 100;
        let outside = (w.outsidePaise ?? 0) / 100;

        if (w.messPaise === undefined || w.outsidePaise === undefined) {
          mess = 0;
          outside = 0;
          for (const d of dailyChartData) {
            const dayNum = Number(d.date.slice(-2));
            if (dayNum >= startDay && dayNum <= endDay) {
              mess += d.mess;
              outside += d.outside;
            }
          }
        }

        const total = isAdmin ? w.totalPaise / 100 : mess + outside;
        return {
          weekNumber: w.weekNumber,
          label: w.label,
          rangeLabel: `${w.startDate.slice(5)} to ${w.endDate.slice(5)}`,
          mess,
          outside,
          total,
        };
      });
    }

    const ranges = [
      { weekNumber: 1, start: 1, end: 7, label: 'Week 1 (1st - 7th)' },
      { weekNumber: 2, start: 8, end: 14, label: 'Week 2 (8th - 14th)' },
      { weekNumber: 3, start: 15, end: 21, label: 'Week 3 (15th - 21st)' },
      { weekNumber: 4, start: 22, end: 28, label: 'Week 4 (22nd - 28th)' },
      { weekNumber: 5, start: 29, end: 31, label: 'Week 5 (29th - End)' },
    ];
    return ranges.map((w) => {
      let mess = 0;
      let outside = 0;
      let hostel = 0;
      for (const d of dailyChartData) {
        const dayNum = Number(d.date.slice(-2));
        if (dayNum >= w.start && dayNum <= w.end) {
          mess += d.mess;
          outside += d.outside;
          hostel += d.hostel;
        }
      }
      return {
        weekNumber: w.weekNumber,
        label: w.label,
        rangeLabel: `Day ${w.start}–${w.end}`,
        mess,
        outside,
        total: isAdmin ? hostel + mess + outside : mess + outside,
      };
    });
  }, [publicData?.charts?.weeklySummary, dailyChartData, isAdmin]);

  const outsideBarChartData = publicData?.charts
    ? publicData.charts.outsideCategoryBreakdown.map((c) => ({
        category: c.category,
        label: c.name,
        amount: c.amountPaise / 100,
        percentage: c.percentage,
      }))
    : categoryBreakdown;

  const momData = publicData?.charts?.momComparison?.hasPreviousData
    ? [
        {
          metric: 'Total Net Spend',
          current: publicData.charts.momComparison.currentTotalPaise / 100,
          previous: publicData.charts.momComparison.previousTotalPaise / 100,
          diff: publicData.charts.momComparison.absoluteChangePaise / 100,
          diffPct: publicData.charts.momComparison.percentageChange || 0,
        },
      ]
    : [];

  const showMomComparison = effectivePeriod < currentMonth && momData.length > 0;
  const todayMeals = publicData?.mealBreakdown?.byDate?.[today];
  const todayBreakfast = (todayMeals?.breakfastPaise ?? 0) / 100;
  const todayDinner = (todayMeals?.dinnerPaise ?? 0) / 100;
  const todayMealsTotal = (todayMeals?.totalPaise ?? 0) / 100;

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-semibold text-neutral-900 tracking-tight">
              Expense Overview
            </h1>
            <StatusBadge
              status={isPeriodPublished ? 'Published Statement' : 'Live User View'}
              variant={isPeriodPublished ? 'published' : 'info'}
            />
          </div>
          <p className="text-xs text-neutral-600 mt-1">
            {isAdmin
              ? 'Full overview of monthly expenses · Ahilya Sadan, Dayal Residency, Lucknow · INR (₹)'
              : 'Read-only current month overview of hostel mess and outside spending · INR (₹)'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin ? (
            <MonthSelector showPublicationBadge={false} />
          ) : (
            <span className="px-3 py-1.5 rounded-lg bg-white border border-neutral-200 text-xs font-medium text-neutral-700 tabular-nums">
              Current month · {currentMonth}
            </span>
          )}
          <Link to="/calendar">
            <Button
              variant="outline"
              size="sm"
              iconLeft={<CalendarDays className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />}
            >
              Meal Calendar
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            onClick={() => void refetch()}
          >
            Refresh
          </Button>
          {isAdmin && (
            <>
              <Button
                variant="outline"
                size="sm"
                iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />}
                onClick={handleExportCsv}
                title="Export CSV report"
              >
                Export CSV
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconLeft={<FileText className="w-4 h-4" strokeWidth={1.5} />}
                onClick={handleExportPdf}
                title="Download PDF report"
              >
                Download PDF
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Today's Meals Card (Current Date) */}
      <section aria-label="Today's Meals" className="rounded-2xl bg-white border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-neutral-900">Today&apos;s Meals</h2>
              <span className="px-2 py-0.5 rounded bg-neutral-100 border border-neutral-200 text-[11px] font-mono text-neutral-700 tabular-nums">
                {today}
              </span>
            </div>
            <p className="text-xs text-neutral-500 mt-0.5">
              {todayMeals && todayMeals.mealCount > 0
                ? `${todayMeals.mealCount} meal ${todayMeals.mealCount === 1 ? 'entry' : 'entries'} logged today`
                : 'No meals logged for today yet'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold font-mono tabular-nums text-neutral-900">
              {formatINR(todayMealsTotal, todayMealsTotal % 1 !== 0)}
            </span>
            <Link
              to="/calendar"
              className="text-xs font-medium text-neutral-700 hover:text-neutral-900 hover:underline"
            >
              Meal Calendar &rarr;
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                <Coffee className="w-4 h-4" strokeWidth={1.5} />
              </span>
              <div>
                <div className="text-xs font-medium text-neutral-900">Breakfast (Morning)</div>
                <div className="text-[11px] text-neutral-500">
                  {todayMeals?.breakfastCount ? `${todayMeals.breakfastCount} entry` : 'Not logged'}
                </div>
              </div>
            </div>
            <span className="text-sm font-semibold font-mono tabular-nums text-neutral-900">
              {formatINR(todayBreakfast, todayBreakfast % 1 !== 0)}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4" strokeWidth={1.5} />
              </span>
              <div>
                <div className="text-xs font-medium text-neutral-900">Dinner</div>
                <div className="text-[11px] text-neutral-500">
                  {todayMeals?.dinnerCount ? `${todayMeals.dinnerCount} entry` : 'Not logged'}
                </div>
              </div>
            </div>
            <span className="text-sm font-semibold font-mono tabular-nums text-neutral-900">
              {formatINR(todayDinner, todayDinner % 1 !== 0)}
            </span>
          </div>
        </div>
      </section>

      {/* Monthly Summary KPI Cards */}
      <section aria-label="Monthly Expense Summary" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-neutral-500">
            Monthly Expense Summary · {effectivePeriod}
          </h2>
          <span className="text-xs text-neutral-500 font-mono tabular-nums">
            {isAdmin ? '9 Metrics' : '4 Public Metrics'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {isAdmin && (
            <StatCard
              title="1. Hostel Room Fee"
              amount={hostelFee}
              subtitle="₹2,600 Default Baseline"
              icon={<Home className="w-4 h-4" strokeWidth={1.5} />}
              iconBgColor="bg-neutral-100 text-neutral-800 border border-neutral-200"
              statusBadge={{
                text: publicData?.paymentLedger?.hostelStatus ?? 'pending',
                variant: publicData?.paymentLedger?.hostelStatus === 'paid' ? 'paid' : 'pending',
              }}
            />
          )}

          <StatCard
            title={isAdmin ? '2. Mess Dining Expenses' : '1. Mess Dining Expenses'}
            amount={messExpense}
            subtitle={
              publicData?.paymentLedger?.messMode === 'fixed'
                ? 'Fixed Monthly Plan'
                : `Breakfast ${formatINR(breakfastTotal)} (${breakfastCount}) · Dinner ${formatINR(dinnerTotal)} (${dinnerCount})`
            }
            icon={<UtensilsCrossed className="w-4 h-4" strokeWidth={1.5} />}
            iconBgColor="bg-emerald-50 text-emerald-700 border border-emerald-200"
            statusBadge={{
              text: publicData?.paymentLedger?.messMode === 'fixed' ? 'fixed' : 'per_meal',
              variant: publicData?.paymentLedger?.messMode === 'fixed' ? 'fixed' : 'per_meal',
            }}
          />

          <StatCard
            title={isAdmin ? '3. Outside Spending' : '2. Outside Spending'}
            amount={outsideExpense}
            subtitle="Snacks, street food & deliveries"
            icon={<Receipt className="w-4 h-4" strokeWidth={1.5} />}
            iconBgColor="bg-amber-50 text-amber-800 border border-amber-200"
          />

          <StatCard
            title={isAdmin ? '4. Total Recognized Spend' : '3. Mess + Outside Total'}
            amount={isAdmin ? totalExpense : messExpense + outsideExpense}
            subtitle={isAdmin ? 'Hostel + Mess + Outside' : 'Mess Dining + Outside Living'}
            icon={<Wallet className="w-4 h-4" strokeWidth={1.5} />}
            highlight
          />

          {isAdmin && (
            <>
              <StatCard
                title="5. Monthly Budget Target"
                amount={budget}
                subtitle={budget > 0 ? 'Configured ceiling' : 'No budget limit set'}
                icon={<PiggyBank className="w-4 h-4" strokeWidth={1.5} />}
              />

              <StatCard
                title="6. Remaining Budget"
                amount={remaining}
                subtitle={isOverBudget ? 'Over budget' : 'Available balance'}
                icon={<TrendingDown className="w-4 h-4" strokeWidth={1.5} />}
                alert={isOverBudget}
              />

              <StatCard
                title="7. Budget Utilization"
                amount={0}
                subtitle={`${utilization.toFixed(1)}% of monthly budget`}
                icon={<TrendingUp className="w-4 h-4" strokeWidth={1.5} />}
                statusBadge={{
                  text: `${utilization.toFixed(1)}%`,
                  variant: isOverBudget ? 'suspended' : 'active',
                }}
              />
            </>
          )}

          <StatCard
            title={isAdmin ? '8. Average Daily Spend' : '4. Average Daily Spend'}
            amount={averageDaily}
            subtitle={averageDailySubtitle}
            icon={<Calendar className="w-4 h-4" strokeWidth={1.5} />}
          />

          {isAdmin && (
            <StatCard
              title="9. Highest Spending Day"
              amount={highestDayAmount}
              subtitle={highestDaySubtitle}
              icon={<Calendar className="w-4 h-4" strokeWidth={1.5} />}
            />
          )}
        </div>
      </section>

      {/* Week-Wise Expense Summary (Always visible; public users see ONLY week-wise, never day-wise) */}
      <section id="week-wise" aria-label="Week-Wise Expense Summary" className="scroll-mt-20 rounded-2xl bg-white border border-neutral-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Week-Wise Expenses · {effectivePeriod}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Weekly totals across hostel mess dining and outside spending
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums font-semibold text-neutral-900 bg-neutral-100 px-2.5 py-1 rounded border border-neutral-200">
            Total: {formatINR(isAdmin ? totalExpense : messExpense + outsideExpense)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-500 text-[11px]">
                <th className="py-3 px-6 font-medium">Week</th>
                <th className="py-3 px-4 font-medium text-right">Mess Dining</th>
                <th className="py-3 px-4 font-medium text-right">Outside</th>
                <th className="py-3 px-6 font-medium text-right">Week Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {weeklyRows.map((week) => (
                <tr key={week.weekNumber} className="hover:bg-neutral-50 transition-colors">
                  <td className="py-3 px-6 font-medium text-neutral-900">
                    <div>{week.label}</div>
                    <div className="text-[11px] text-neutral-500 font-mono tabular-nums">{week.rangeLabel}</div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">
                    {week.mess > 0 ? formatINR(week.mess) : '—'}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">
                    {week.outside > 0 ? formatINR(week.outside) : '—'}
                  </td>
                  <td className="py-3 px-6 font-mono tabular-nums text-right font-semibold text-neutral-900">
                    {formatINR(week.total)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-neutral-200 bg-neutral-50 font-semibold text-neutral-900">
                <td className="py-3 px-6">Month Total</td>
                <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">{formatINR(messExpense)}</td>
                <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">{formatINR(outsideExpense)}</td>
                <td className="py-3 px-6 font-mono tabular-nums text-right">
                  {formatINR(isAdmin ? totalExpense : messExpense + outsideExpense)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Day-Wise Breakdown (Admin Only — hidden from normal public users) */}
      {isAdmin && (
        <section id="day-wise" aria-label="Day-Wise Expense Totals" className="scroll-mt-20 rounded-2xl bg-white border border-neutral-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                Day-Wise Total Expenses · {effectivePeriod}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Daily total recognized expenditure across hostel room fee, mess meals, and outside spending
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-neutral-900 bg-neutral-100 px-2.5 py-1 rounded border border-neutral-200">
              Total: {formatINR(totalExpense)}
            </span>
          </div>

          {dailyChartData.filter((d) => d.total > 0).length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              No daily expenses recorded for {effectivePeriod} yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-500 text-[11px]">
                    <th className="py-3 px-6 font-medium">Date</th>
                    <th className="py-3 px-4 font-medium text-right">Hostel Fee</th>
                    <th className="py-3 px-4 font-medium text-right">Mess Dining</th>
                    <th className="py-3 px-4 font-medium text-right">Outside</th>
                    <th className="py-3 px-6 font-medium text-right">Day Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {dailyChartData
                    .filter((d) => d.total > 0)
                    .map((day) => (
                      <tr key={day.date} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3 px-6 font-mono tabular-nums font-medium text-neutral-900">
                          {day.date}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-neutral-600">
                          {day.hostel > 0 ? formatINR(day.hostel) : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">
                          {day.mess > 0 ? formatINR(day.mess) : '—'}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">
                          {day.outside > 0 ? formatINR(day.outside) : '—'}
                        </td>
                        <td className="py-3 px-6 font-mono tabular-nums text-right font-semibold text-neutral-900">
                          {formatINR(day.total)}
                        </td>
                      </tr>
                    ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-neutral-200 bg-neutral-50 font-semibold text-neutral-900">
                    <td className="py-3 px-6">Month Total</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right">{formatINR(hostelFee)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-emerald-700">{formatINR(messExpense)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-right text-amber-700">{formatINR(outsideExpense)}</td>
                    <td className="py-3 px-6 font-mono tabular-nums text-right">{formatINR(totalExpense)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      )}

      {publicData && publicData.insights && publicData.insights.length > 0 && (
        <div className="p-5 rounded-2xl bg-neutral-50 border border-neutral-200 space-y-3">
          <div className="flex items-center gap-2 text-neutral-900">
            <FileText className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
            <h2 className="text-xs font-semibold text-neutral-900">
              Monthly Spending Insights · {activePeriod}
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs text-neutral-700">
            {publicData.insights.map((insight, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-neutral-500 font-bold">·</span>
                <span className="leading-relaxed">{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Charts Grid */}
      <div className={`grid grid-cols-1 ${isAdmin ? 'lg:grid-cols-3' : 'lg:grid-cols-1'} gap-6`}>
        {isAdmin && (
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">
                  Daily Expenditure Run-Rate
                </h2>
                <p className="text-xs text-neutral-500">
                  Day-by-day totals across room fees, dining meals, and outside living costs
                </p>
              </div>
              <span className="text-xs font-mono text-neutral-700 bg-neutral-100 px-2.5 py-1 rounded border border-neutral-200 tabular-nums">
                {activePeriod}
              </span>
            </div>

            <DailyExpenseTrendChart data={dailyChartData} />
          </div>
        )}

        <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Cost Center Distribution
            </h2>
            <p className="text-xs text-neutral-500">
              {isAdmin ? 'Accommodation vs Mess vs Outside Spending' : 'Mess Dining vs Outside Spending'}
            </p>
          </div>

          <ExpenseDistributionDonutChart
            hostelFee={isAdmin ? hostelFee : 0}
            messExpense={messExpense}
            outsideExpense={outsideExpense}
          />
        </div>
      </div>

      {/* Outside Spending Category Breakdown & Conditional MoM Comparison (only after month completes) */}
      <div id="outside" className={`scroll-mt-20 grid grid-cols-1 ${showMomComparison ? 'lg:grid-cols-2' : 'lg:grid-cols-1'} gap-6`}>
        <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                Outside Spending by Category
              </h2>
              <p className="text-xs text-neutral-500">
                Breakdown across food deliveries, street food, and groceries
              </p>
            </div>
            <span className="text-xs font-mono text-neutral-900 font-semibold tabular-nums">
              {formatINR(outsideExpense)}
            </span>
          </div>

          <CategoryBreakdownBarChart data={outsideBarChartData} />
        </div>

        {showMomComparison && (
          <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">
                  Month-over-Month Trend
                </h2>
                <p className="text-xs text-neutral-500">
                  Comparison against the preceding cycle
                </p>
              </div>
              {publicData?.charts?.momComparison?.hasPreviousData && (
                <span
                  className={`text-xs font-mono font-semibold px-2 py-0.5 rounded ${
                    publicData.charts.momComparison.percentageChange &&
                    publicData.charts.momComparison.percentageChange > 0
                      ? 'bg-rose-50 text-rose-700 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {publicData.charts.momComparison.percentageChange &&
                  publicData.charts.momComparison.percentageChange > 0
                    ? `+${publicData.charts.momComparison.percentageChange}%`
                    : `${publicData.charts.momComparison.percentageChange}%`}
                </span>
              )}
            </div>

            <MonthOverMonthComparisonChart
              data={momData}
              currentPeriodName={activePeriod}
              previousPeriodName={publicData?.charts?.momComparison?.previousPeriod || 'Previous Cycle'}
            />
          </div>
        )}
      </div>

      {/* Domain Separation Footer */}
      <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-200 flex items-start gap-3 text-xs text-neutral-600">
        <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" strokeWidth={1.5} />
        <div className="space-y-0.5">
          <strong className="text-neutral-900 block text-xs">Edu Ledger Read-Only User View</strong>
          <p className="text-neutral-600 text-[11px] leading-relaxed">
            {isAdmin
              ? 'Hostel accommodation charges (₹2,600/month) remain cleanly separated from mess dining totals and outside expenses. Only verified Admin sessions can add or edit entries.'
              : 'Public view shows monthly and week-wise totals for mess dining and outside expenses. Confidential hostel room fees, day-wise breakdowns, budgets, and reports are restricted to Admin accounts.'}
          </p>
        </div>
      </div>
    </div>
  );
};
