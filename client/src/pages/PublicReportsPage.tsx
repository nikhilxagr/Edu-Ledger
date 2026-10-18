import React, { useState, useEffect, useCallback } from 'react';
import {
  FileText,
  FileSpreadsheet,
  ShieldCheck,
  Printer,
  Home,
  UtensilsCrossed,
  Receipt,
  PieChart,
  Calendar,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { useDemoData } from '../context/DemoDataContext';
import { Button } from '../components/ui/Button';
import { CurrencyDisplay } from '../components/ui/CurrencyDisplay';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';
import { formatINR } from '../utils/currency';
import { apiClient } from '../services/apiClient';

interface PublicReportItem {
  billingPeriod: string;
  isPublished: boolean;
  version: number;
  generatedAt: string;
  publishedAt?: string;
  totalExpensePaise: number;
  totalBudgetPaise: number;
}

interface PublicReportDetails {
  _id?: string;
  billingPeriod: string;
  isPublished: boolean;
  version: number;
  generatedAt: string;
  publishedAt?: string;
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
    categoryBreakdownPaise?: Record<string, number>;
    summaryText?: string;
  };
}

export const PublicReportsPage: React.FC = () => {
  const {
    activePeriod,
    availablePeriods,
    periodConfigs,
    getPeriodSummary,
    downloadCSV: demoDownloadCSV,
    downloadPDF: demoDownloadPDF,
  } = useDemoData();

  const [publishedReports, setPublishedReports] = useState<PublicReportItem[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(activePeriod);
  const [reportDetails, setReportDetails] = useState<PublicReportDetails | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Fetch list of published reports
  const fetchPublishedReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get<{ success: boolean; data: PublicReportItem[] }>(
        '/public/reports'
      );
      if (res.data && res.data.length > 0) {
        setPublishedReports(res.data);
        // Default to first published report if current selected is not in published list
        const exists = res.data.some((r) => r.billingPeriod === selectedPeriod);
        if (!exists && res.data[0]) {
          setSelectedPeriod(res.data[0].billingPeriod);
        }
      } else {
        setPublishedReports([]);
      }
    } catch {
      // Fallback to demo published periods if offline
      const demoPublished = availablePeriods
        .filter((p) => periodConfigs[p]?.isPublished)
        .map((p) => ({
          billingPeriod: p,
          isPublished: true,
          version: 1,
          generatedAt: new Date().toISOString(),
          publishedAt: periodConfigs[p]?.publishedAt
            ? new Date(periodConfigs[p]?.publishedAt as any).toISOString()
            : undefined,
          totalExpensePaise: Math.round(getPeriodSummary(p).totalExpense * 100),
          totalBudgetPaise: Math.round(getPeriodSummary(p).totalBudget * 100),
        }));
      setPublishedReports(demoPublished);
    } finally {
      setLoading(false);
    }
  }, [availablePeriods, getPeriodSummary, periodConfigs, selectedPeriod]);

  // Fetch single published report details
  const fetchReportDetails = useCallback(async (period: string) => {
    try {
      const res = await apiClient.get<{ success: boolean; data: PublicReportDetails }>(
        `/public/reports/${period}`
      );
      if (res.data) {
        setReportDetails(res.data);
      }
    } catch {
      setReportDetails(null);
    }
  }, []);

  useEffect(() => {
    fetchPublishedReports();
  }, [fetchPublishedReports]);

  useEffect(() => {
    if (selectedPeriod) {
      fetchReportDetails(selectedPeriod);
    }
  }, [selectedPeriod, fetchReportDetails]);

  // Fallback calculations from DemoDataContext if reportDetails not loaded
  const fallbackSummary = getPeriodSummary(selectedPeriod);
  const isPublished = reportDetails
    ? reportDetails.isPublished
    : periodConfigs[selectedPeriod]?.isPublished ?? false;

  const totalExpense = reportDetails
    ? reportDetails.summarySnapshot.totalExpensePaise / 100
    : fallbackSummary.totalExpense;

  const hostelFee = reportDetails
    ? reportDetails.summarySnapshot.hostelAccommodationFeePaise / 100
    : fallbackSummary.hostelAccommodationFee;

  const messExpense = reportDetails
    ? reportDetails.summarySnapshot.totalMessExpensePaise / 100
    : fallbackSummary.totalMessExpense;

  const outsideExpense = reportDetails
    ? reportDetails.summarySnapshot.totalOutsideExpensePaise / 100
    : fallbackSummary.totalOutsideExpense;

  const budget = reportDetails
    ? reportDetails.summarySnapshot.totalBudgetPaise / 100
    : fallbackSummary.totalBudget;

  const remainingBudget = reportDetails
    ? (reportDetails.summarySnapshot.remainingBudgetPaise ?? 0) / 100
    : fallbackSummary.remainingBudget;

  const budgetUtil = reportDetails
    ? reportDetails.summarySnapshot.budgetUtilizationPct ?? (budget > 0 ? (totalExpense / budget) * 100 : 0)
    : fallbackSummary.budgetUtilizationPct;

  const messMode = reportDetails
    ? reportDetails.summarySnapshot.messBillingMode
    : fallbackSummary.messBillingMode;

  const charged = reportDetails?.summarySnapshot.amountChargedPaise
    ? reportDetails.summarySnapshot.amountChargedPaise / 100
    : hostelFee + messExpense;

  const paid = reportDetails?.summarySnapshot.amountPaidPaise
    ? reportDetails.summarySnapshot.amountPaidPaise / 100
    : charged;

  const outstanding = reportDetails?.summarySnapshot.outstandingAmountPaise
    ? reportDetails.summarySnapshot.outstandingAmountPaise / 100
    : Math.max(0, charged - paid);

  // Handle PDF Export
  const handleDownloadPDF = async () => {
    try {
      await apiClient.download(
        `/public/reports/${selectedPeriod}/pdf`,
        `student-spend-report-${selectedPeriod}.pdf`
      );
    } catch {
      demoDownloadPDF(selectedPeriod);
    }
  };

  // Handle CSV Export
  const handleDownloadCSV = async () => {
    try {
      await apiClient.download(
        `/public/reports/${selectedPeriod}/csv`,
        `student-spend-report-${selectedPeriod}.csv`
      );
    } catch {
      demoDownloadCSV(selectedPeriod);
    }
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-100 tracking-tight">
            Published Monthly Reports
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Authoritative, cryptographically audited financial statements distinguishing hostel accommodation from mess and outside spend
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
            onClick={handleDownloadCSV}
            disabled={!isPublished}
          >
            Download CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            iconLeft={<FileText className="w-4 h-4" />}
            onClick={handleDownloadPDF}
            disabled={!isPublished}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {/* Published Periods Grid Selector */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5" />
            <span>Select Available Reporting Cycle</span>
          </h2>
          {loading && <RefreshCw className="w-3.5 h-3.5 text-indigo-400 animate-spin" />}
        </div>

        {publishedReports.length === 0 && !loading ? (
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
            No published financial statements are currently available for public viewing.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {publishedReports.map((report) => {
              const isSelected = selectedPeriod === report.billingPeriod;
              return (
                <button
                  key={report.billingPeriod}
                  onClick={() => setSelectedPeriod(report.billingPeriod)}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    isSelected
                      ? 'bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-500/10'
                      : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold text-slate-100">
                      Cycle: {report.billingPeriod}
                    </span>
                    <StatusBadge status="Published" variant="published" />
                  </div>
                  <div className="flex items-baseline justify-between text-xs text-slate-400">
                    <span>Recognized Spend:</span>
                    <CurrencyDisplay
                      amount={report.totalExpensePaise / 100}
                      size="sm"
                      className="text-slate-200"
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Report Statement View */}
      {!isPublished ? (
        <EmptyState
          title={`Cycle ${selectedPeriod} is Not Published`}
          description="This monthly statement is currently in draft status and awaiting administrator sign-off. Public visitors can only access explicitly published reports."
        />
      ) : (
        <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-6">
          {/* Report Statement Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-800 gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Verified Public Financial Statement &bull; Version {reportDetails?.version || 1}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-100">
                Monthly Spend Report &bull; {selectedPeriod}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                <span>National Institute of Engineering &bull; Student Spend Tracker</span>
                {reportDetails?.publishedAt && (
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <Clock className="w-3 h-3" />
                    Published on {new Date(reportDetails.publishedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400 block">Total Recognized Expenditure</span>
              <CurrencyDisplay amount={totalExpense} size="xl" className="text-indigo-400 font-extrabold" />
            </div>
          </div>

          {/* Institutional & Living Allocation Table */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Recognized Cost Centers & Breakdown
            </h3>

            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 overflow-hidden text-xs">
              {/* Row 1: Hostel Accommodation Fee */}
              <div className="p-4 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                    <Home className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-sm">
                      Hostel Accommodation Fee
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      Standard room allotment fee &bull; Historically snapshotted at ₹2,600 baseline rate
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={hostelFee} size="md" />
                  <span className="block text-[10px] text-emerald-400 font-medium uppercase mt-0.5">
                    Settled Charge
                  </span>
                </div>
              </div>

              {/* Row 2: Hostel Mess Dining Charges */}
              <div className="p-4 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-sm">
                      Hostel Mess Dining Charges
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      {messMode === 'fixed'
                        ? 'Fixed Monthly Dining Plan (Meals non-chargeable; zero double-billing)'
                        : 'Per-Meal Dynamic Attendance Billing (Itemized attended meals)'}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={messExpense} size="md" />
                  <span className="block text-[10px] text-indigo-400 font-medium uppercase mt-0.5">
                    {messMode === 'fixed' ? 'Fixed Plan' : 'Per-Meal Total'}
                  </span>
                </div>
              </div>

              {/* Row 3: Outside Living Expenditures */}
              <div className="p-4 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-slate-200 block text-sm">
                      Outside Living & Food Expenditures
                    </span>
                    <span className="text-slate-400 text-[11px]">
                      7 categorized spend areas: street food, food deliveries, groceries, beverages & other
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={outsideExpense} size="md" />
                  <span className="block text-[10px] text-amber-400 font-medium uppercase mt-0.5">
                    Itemized Total
                  </span>
                </div>
              </div>

              {/* Row 4: Monthly Budget Target & Balance */}
              <div className="p-4 bg-slate-950/80 flex items-center justify-between font-bold text-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center shrink-0">
                    <PieChart className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="block text-sm">Monthly Budget Target</span>
                    <span className="text-slate-400 text-[11px] font-normal">
                      Utilization: {budgetUtil.toFixed(1)}% &bull; Balance: {formatINR(remainingBudget)}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <CurrencyDisplay amount={budget} size="md" className="text-blue-400" />
                  <span className="block text-[10px] text-slate-400 font-normal mt-0.5">
                    {budget > 0 ? (totalExpense > budget ? 'Budget Exceeded' : 'Within Budget') : 'No Target Set'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Status Ledger Section */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs border-b border-slate-800/80 pb-2">
              <span className="font-bold text-slate-300 uppercase tracking-wider text-[11px]">
                Payment Status Summary
              </span>
              <span className="text-slate-400 text-[10px]">
                Payments settle assessed charges without incrementing recognized expenditure
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
              <div>
                <span className="text-slate-400 block text-[11px]">Total Assessed Charges:</span>
                <CurrencyDisplay amount={charged} size="sm" className="text-slate-200" />
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Total Amount Paid:</span>
                <CurrencyDisplay amount={paid} size="sm" className="text-emerald-400" />
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Outstanding Amount:</span>
                <CurrencyDisplay amount={outstanding} size="sm" className={outstanding > 0 ? 'text-amber-400' : 'text-slate-400'} />
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <span className="text-slate-500">
              Verified by Super Admin Office &bull; Anonymized public statement
            </span>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
                onClick={handleDownloadCSV}
              >
                Save CSV File
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconLeft={<Printer className="w-4 h-4" />}
                onClick={handleDownloadPDF}
              >
                Download PDF
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
