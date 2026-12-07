import React, { useState, useEffect, useCallback } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  CheckCircle2,
  AlertCircle,
  Eye,
  Lock,
  RefreshCw,
  History,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';
import { MonthSelector } from '../../components/ui/MonthSelector';
import { apiClient } from '../../services/apiClient';
import { formatINR } from '../../utils/currency';
import { SettlementPanel } from '../../components/admin/SettlementPanel';
import { useRealtimeDomainEvents } from '../../lib/socket';

interface ApiReportDetails {
  report: {
    _id?: string;
    billingPeriod: string;
    isPublished: boolean;
    version: number;
    generatedAt: string;
    publishedAt?: string;
    publishedBy?: string;
    notes?: string;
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
      categoryBreakdownPaise?: Record<string, number>;
    };
  } | null;
  liveAnalytics?: {
    kpis: {
      hostelAccommodationChargesPaise: number;
      messExpenditurePaise: number;
      outsideSpendingPaise: number;
      totalRecognizedExpenditurePaise: number;
      monthlyBudgetPaise: number;
      remainingBudgetPaise: number | null;
      budgetUtilizationPct: number;
    };
    paymentLedger: {
      totalChargedPaise: number;
      totalPaidPaise: number;
      totalOutstandingPaise: number;
      mess: { mode: 'fixed' | 'per_meal' };
    };
    charts: {
      outsideCategoryBreakdown: Array<{
        category: string;
        name: string;
        amountPaise: number;
        percentage: number;
      }>;
    };
  };
  isPublished: boolean;
  isStale: boolean;
  canPublish: boolean;
}

interface AuditHistoryItem {
  _id: string;
  action: string;
  performedBy: string;
  performerEmail?: string;
  changesSummary: string;
  timestamp: string;
}

export const AdminReportsPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    togglePublishReport,
    downloadCSV: demoDownloadCSV,
    downloadPDF: demoDownloadPDF,
  } = useDemoData();

  const [reportData, setReportData] = useState<ApiReportDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Dialog & Modal states
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);
  const [confirmUnpublishOpen, setConfirmUnpublishOpen] = useState(false);
  const [confirmRepublishOpen, setConfirmRepublishOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [auditHistory, setAuditHistory] = useState<AuditHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Load report data from backend
  const loadReport = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const res = await apiClient.get<{ success: boolean; data: ApiReportDetails }>(
        `/admin/reports/${activePeriod}`
      );
      if (res.data) {
        setReportData(res.data);
      }
    } catch {
      // Fallback gracefully to demo state if offline
      setReportData(null);
    } finally {
      setLoading(false);
    }
  }, [activePeriod]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  useRealtimeDomainEvents(
    [
      'report:published',
      'meal:updated',
      'mess:updated',
      'outside-expenses:updated',
      'hostel-fees:updated',
      'budgets:updated',
      'settlement:updated',
    ],
    () => {
      void loadReport();
    }
  );

  const isPublished = reportData ? reportData.isPublished : currentSummary.isPublished;
  const isStale = reportData?.isStale ?? false;
  const hasReport = !!reportData?.report;

  // Handle Publish
  const handlePublish = async () => {
    setActionLoading(true);
    try {
      await apiClient.post(`/admin/reports/${activePeriod}/publish`, {});
      togglePublishReport(activePeriod, true);
      setFeedback({ type: 'success', message: `Report for ${activePeriod} published successfully!` });
      await loadReport();
    } catch (err: any) {
      togglePublishReport(activePeriod, true);
      setFeedback({ type: 'success', message: `Report for ${activePeriod} published (Demo Mode).` });
    } finally {
      setActionLoading(false);
      setConfirmPublishOpen(false);
    }
  };

  // Handle Unpublish
  const handleUnpublish = async () => {
    setActionLoading(true);
    try {
      await apiClient.post(`/admin/reports/${activePeriod}/unpublish`, {});
      togglePublishReport(activePeriod, false);
      setFeedback({ type: 'success', message: `Report for ${activePeriod} unpublished. Public access revoked.` });
      await loadReport();
    } catch (err: any) {
      togglePublishReport(activePeriod, false);
      setFeedback({ type: 'success', message: `Report for ${activePeriod} unpublished (Demo Mode).` });
    } finally {
      setActionLoading(false);
      setConfirmUnpublishOpen(false);
    }
  };

  // Handle Republish
  const handleRepublish = async () => {
    setActionLoading(true);
    try {
      await apiClient.post(`/admin/reports/${activePeriod}/republish`, {});
      setFeedback({ type: 'success', message: `Report for ${activePeriod} republished with latest financial data.` });
      await loadReport();
    } catch {
      setFeedback({ type: 'error', message: 'Failed to republish report.' });
    } finally {
      setActionLoading(false);
      setConfirmRepublishOpen(false);
    }
  };

  // Handle Draft Generation
  const handleGenerateDraft = async () => {
    setActionLoading(true);
    try {
      await apiClient.post('/admin/reports/generate', { billingPeriod: activePeriod });
      setFeedback({ type: 'success', message: `Draft snapshot for ${activePeriod} generated successfully.` });
      await loadReport();
    } catch {
      setFeedback({ type: 'error', message: 'Failed to generate draft report.' });
    } finally {
      setActionLoading(false);
    }
  };

  // Handle PDF Export
  const handleDownloadPDF = async () => {
    try {
      await apiClient.download(
        `/admin/reports/${activePeriod}/pdf`,
        `student-spend-report-${activePeriod}.pdf`
      );
    } catch {
      demoDownloadPDF(activePeriod);
    }
  };

  // Handle CSV Export
  const handleDownloadCSV = async () => {
    try {
      await apiClient.download(
        `/admin/reports/${activePeriod}/csv`,
        `student-spend-report-${activePeriod}.csv`
      );
    } catch {
      demoDownloadCSV(activePeriod);
    }
  };

  // Open Audit History
  const openAuditHistory = async () => {
    setHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const res = await apiClient.get<{ success: boolean; data: AuditHistoryItem[] }>(
        `/admin/reports/${activePeriod}/history`
      );
      setAuditHistory(res.data || []);
    } catch {
      setAuditHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Calculate presentation amounts in Rupees
  const snapshot = reportData?.report?.summarySnapshot;
  const live = reportData?.liveAnalytics;

  const totalExpense = snapshot
    ? snapshot.totalExpensePaise / 100
    : live
    ? live.kpis.totalRecognizedExpenditurePaise / 100
    : currentSummary.totalExpense;

  const hostelFee = snapshot
    ? snapshot.hostelAccommodationFeePaise / 100
    : live
    ? live.kpis.hostelAccommodationChargesPaise / 100
    : currentSummary.hostelAccommodationFee;

  const messExpense = snapshot
    ? snapshot.totalMessExpensePaise / 100
    : live
    ? live.kpis.messExpenditurePaise / 100
    : currentSummary.totalMessExpense;

  const outsideSpend = snapshot
    ? snapshot.totalOutsideExpensePaise / 100
    : live
    ? live.kpis.outsideSpendingPaise / 100
    : currentSummary.totalOutsideExpense;

  const budget = snapshot
    ? snapshot.totalBudgetPaise / 100
    : live
    ? live.kpis.monthlyBudgetPaise / 100
    : currentSummary.totalBudget;

  const remainingBudget = snapshot
    ? (snapshot.remainingBudgetPaise ?? 0) / 100
    : live
    ? (live.kpis.remainingBudgetPaise ?? 0) / 100
    : currentSummary.remainingBudget;

  const budgetUtil = snapshot
    ? snapshot.budgetUtilizationPct ?? (budget > 0 ? (totalExpense / budget) * 100 : 0)
    : live
    ? live.kpis.budgetUtilizationPct
    : currentSummary.budgetUtilizationPct;

  const charged = snapshot?.amountChargedPaise
    ? snapshot.amountChargedPaise / 100
    : live?.paymentLedger
    ? live.paymentLedger.totalChargedPaise / 100
    : hostelFee + messExpense;

  const paid = snapshot?.amountPaidPaise
    ? snapshot.amountPaidPaise / 100
    : live?.paymentLedger
    ? live.paymentLedger.totalPaidPaise / 100
    : charged;

  const outstanding = snapshot?.outstandingAmountPaise
    ? snapshot.outstandingAmountPaise / 100
    : live?.paymentLedger
    ? live.paymentLedger.totalOutstandingPaise / 100
    : Math.max(0, charged - paid);

  return (
    <div className="space-y-8">
      {/* Top Header */}
      <PageHeader
        title="Report Generation & Publication Portal"
        description={`Author, preview, publish, and audit monthly expenditure statements for public scrutiny &bull; Cycle: ${activePeriod}`}
        badge={
          <div className="flex items-center gap-2">
            <StatusBadge
              status={isPublished ? `Published (v${reportData?.report?.version || 1})` : 'Draft Mode'}
              variant={isPublished ? 'published' : 'draft'}
            />
            {isStale && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                Stale (Outdated)
              </span>
            )}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <MonthSelector showPublicationBadge={false} />
            <Button
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              onClick={loadReport}
              disabled={loading}
            >
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
              onClick={handleDownloadCSV}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<FileText className="w-4 h-4 text-indigo-400" />}
              onClick={handleDownloadPDF}
            >
              Export PDF
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<History className="w-4 h-4 text-slate-400" />}
              onClick={openAuditHistory}
            >
              Audit Log
            </Button>
            {isPublished ? (
              <Button
                variant="danger"
                size="sm"
                iconLeft={<Lock className="w-4 h-4" />}
                onClick={() => setConfirmUnpublishOpen(true)}
                disabled={actionLoading}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                iconLeft={<Eye className="w-4 h-4" />}
                onClick={() => setConfirmPublishOpen(true)}
                disabled={actionLoading}
              >
                Publish Statement
              </Button>
            )}
          </div>
        }
      />

      <SettlementPanel billingPeriod={activePeriod} />

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-neutral-500 hover:text-neutral-900 font-medium">
            Dismiss
          </button>
        </div>
      )}

      {/* Stale Warning Banner */}
      {isStale && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" strokeWidth={1.5} />
            <div>
              <span className="font-semibold block text-sm">Statement data outdated</span>
              <span className="text-xs text-amber-800">
                Underlying financial records have been modified since this report was generated. Republish to update the public statement.
              </span>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            iconLeft={<RefreshCw className={`w-4 h-4 ${actionLoading ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            onClick={() => setConfirmRepublishOpen(true)}
            disabled={actionLoading}
            className="shrink-0"
          >
            Republish Updated Report
          </Button>
        </div>
      )}

      {/* Publication Status Card */}
      <div
        className={`p-6 rounded-2xl border ${
          isPublished
            ? 'bg-emerald-50/60 border-emerald-200 text-emerald-900'
            : 'bg-white border-neutral-200 text-neutral-700'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPublished ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-100 text-neutral-600'
              }`}
            >
              {isPublished ? <CheckCircle2 className="w-6 h-6" strokeWidth={1.5} /> : <AlertCircle className="w-6 h-6" strokeWidth={1.5} />}
            </div>
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                {isPublished
                  ? `Cycle ${activePeriod} is published (Version ${reportData?.report?.version || 1})`
                  : `Cycle ${activePeriod} is in draft mode`}
              </h2>
              <p className="text-xs text-neutral-600 mt-0.5">
                {isPublished
                  ? `Published on ${new Date(reportData?.report?.publishedAt || currentSummary.publishedAt || '').toLocaleString()}. Public visitors can view the verified statement and download PDF/CSV.`
                  : 'Currently restricted to Admin. Live overview exports remain accessible without admin redirect.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!hasReport && (
              <Button
                variant="outline"
                size="sm"
                iconLeft={<Sparkles className="w-4 h-4 text-indigo-400" />}
                onClick={handleGenerateDraft}
                disabled={actionLoading}
              >
                Generate Draft Snapshot
              </Button>
            )}
            <Button
              variant={isPublished ? 'outline' : 'primary'}
              size="sm"
              onClick={() => (isPublished ? setConfirmUnpublishOpen(true) : setConfirmPublishOpen(true))}
              disabled={actionLoading}
            >
              {isPublished ? 'Revert to Draft' : 'Publish to Public Portal'}
            </Button>
          </div>
        </div>
      </div>

      {/* Statement Audit Preview */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-4">
          <div>
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Authoritative Statement Audit Preview
            </span>
            <h3 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
              Monthly Spend Statement &bull; {activePeriod}
            </h3>
            <span className="text-[11px] text-slate-500">
              National Institute of Engineering &bull; Student Expense Tracker
            </span>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-500 block">Total Recognized Expenditure</span>
            <CurrencyDisplay amount={totalExpense} size="xl" className="text-slate-950 font-black" />
          </div>
        </div>

        {/* 4-Column Executive Metric Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          {/* Hostel Fee */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 shadow-2xs space-y-2">
            <span className="text-slate-500 block uppercase tracking-wider text-[10px] font-semibold">
              Hostel Accommodation Charges
            </span>
            <CurrencyDisplay amount={hostelFee} size="lg" className="text-slate-950 font-black" />
            <p className="text-[11px] text-slate-500">
              ₹2,600 baseline rate snapshot &bull; Segregated from dining
            </p>
          </div>

          {/* Mess Dining */}
          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200/80 shadow-2xs space-y-2">
            <span className="text-emerald-800 block uppercase tracking-wider text-[10px] font-semibold">
              Hostel Mess Dining Charges
            </span>
            <CurrencyDisplay amount={messExpense} size="lg" className="text-emerald-700 font-black" />
            <p className="text-[11px] text-slate-500">
              Mode: {snapshot?.messBillingMode === 'fixed' || live?.paymentLedger.mess.mode === 'fixed' ? 'Fixed Monthly Plan' : 'Per-Meal Dynamic Attendance'}
            </p>
          </div>

          {/* Outside Living */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 shadow-2xs space-y-2">
            <span className="text-amber-800 block uppercase tracking-wider text-[10px] font-semibold">
              Outside Living & Food Spend
            </span>
            <CurrencyDisplay amount={outsideSpend} size="lg" className="text-amber-700 font-black" />
            <p className="text-[11px] text-slate-500">
              7 itemized student spend categories
            </p>
          </div>

          {/* Monthly Budget */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 shadow-2xs space-y-2">
            <span className="text-blue-800 block uppercase tracking-wider text-[10px] font-semibold">
              Monthly Budget Performance
            </span>
            <div className="flex items-baseline justify-between">
              <CurrencyDisplay amount={budget} size="lg" className="text-blue-700 font-black" />
              <span className="text-[11px] font-bold text-slate-700">
                {budgetUtil.toFixed(1)}% util
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              {budget > 0 ? `Remaining: ${formatINR(remainingBudget)}` : 'No budget set'}
            </p>
          </div>
        </div>

        {/* Payment Settlement Ledger */}
        <div className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
          <div className="flex items-center justify-between text-xs border-b border-neutral-200 pb-2">
            <span className="font-semibold text-neutral-800">
              Payment settlement ledger
            </span>
            <span className="text-neutral-500 text-[11px]">
              Payments settle assessed charges without incrementing expenditure totals
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <span className="text-neutral-500 block text-[11px]">Total assessed charges</span>
              <CurrencyDisplay amount={charged} size="md" className="text-neutral-900" />
            </div>
            <div>
              <span className="text-neutral-500 block text-[11px]">Total settled (paid)</span>
              <CurrencyDisplay amount={paid} size="md" className="text-emerald-700" />
            </div>
            <div>
              <span className="text-neutral-500 block text-[11px]">Outstanding balance due</span>
              <CurrencyDisplay amount={outstanding} size="md" className={outstanding > 0 ? 'text-amber-700' : 'text-neutral-600'} />
            </div>
          </div>
        </div>

        {/* Export CTAs */}
        <div className="pt-4 border-t border-neutral-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-neutral-500">
            Authoritative snapshot frozen at time of publication · Preserves historical rates
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />}
              onClick={handleDownloadCSV}
            >
              Export Complete CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<Printer className="w-4 h-4" strokeWidth={1.5} />}
              onClick={handleDownloadPDF}
            >
              Generate Verified PDF
            </Button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        isOpen={confirmPublishOpen}
        onClose={() => setConfirmPublishOpen(false)}
        onConfirm={handlePublish}
        title="Publish Monthly Financial Report"
        message={`Publishing statement for ${activePeriod} will make its verified aggregated summary publicly visible on the portal and enable PDF/CSV downloads for students and visitors.`}
        confirmLabel="Publish Now"
        variant="primary"
      />

      <ConfirmDialog
        isOpen={confirmUnpublishOpen}
        onClose={() => setConfirmUnpublishOpen(false)}
        onConfirm={handleUnpublish}
        title="Unpublish Monthly Report"
        message={`Reverting ${activePeriod} to draft will immediately revoke public access and return an HTTP 404 Not Found to unauthorized visitor and download requests.`}
        confirmLabel="Revoke & Unpublish"
        variant="danger"
      />

      <ConfirmDialog
        isOpen={confirmRepublishOpen}
        onClose={() => setConfirmRepublishOpen(false)}
        onConfirm={handleRepublish}
        title="Republish Updated Statement"
        message={`Underlying records for ${activePeriod} have changed. Republishing will increment the report version, refresh the snapshot figures, and clear the stale flag.`}
        confirmLabel="Republish with Latest Data"
        variant="primary"
      />

      {/* Audit History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title={`Audit Trail & Publication History • ${activePeriod}`}
      >
        <div className="space-y-4">
          {historyLoading ? (
            <div className="p-8 text-center text-xs text-neutral-500">Loading audit history...</div>
          ) : auditHistory.length === 0 ? (
            <div className="p-8 text-center text-xs text-neutral-500">
              No audit events recorded yet for billing cycle {activePeriod}.
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 max-h-96 overflow-y-auto pr-2">
              {auditHistory.map((item) => (
                <div key={item._id} className="py-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-900">{item.action}</span>
                    <span className="text-[11px] text-neutral-500">
                      {new Date(item.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-neutral-700">{item.changesSummary}</p>
                  <span className="text-[10px] text-neutral-500 block">
                    Performed by: {item.performerEmail || String(item.performedBy)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
