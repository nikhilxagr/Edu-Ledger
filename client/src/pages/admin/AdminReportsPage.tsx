import React, { useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  CheckCircle2,
  AlertCircle,
  Eye,
  Lock,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';

export const AdminReportsPage: React.FC = () => {
  const {
    activePeriod,
    currentSummary,
    togglePublishReport,
    downloadCSV,
    downloadPDF,
  } = useDemoData();

  const isPublished = currentSummary.isPublished;
  const [confirmPublishOpen, setConfirmPublishOpen] = useState(false);

  const handleTogglePublish = () => {
    togglePublishReport(activePeriod, !isPublished);
    setConfirmPublishOpen(false);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Report Generation & Publication Portal"
        description={`Author and publish monthly expenditure statements for public scrutiny &bull; Cycle: ${activePeriod}`}
        badge={
          <StatusBadge
            status={isPublished ? 'Published' : 'Draft'}
            variant={isPublished ? 'published' : 'draft'}
          />
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
              onClick={() => downloadCSV(activePeriod)}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<FileText className="w-4 h-4 text-indigo-400" />}
              onClick={() => downloadPDF(activePeriod)}
            >
              Export PDF
            </Button>
            <Button
              variant={isPublished ? 'danger' : 'primary'}
              size="sm"
              iconLeft={isPublished ? <Lock className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              onClick={() => setConfirmPublishOpen(true)}
            >
              {isPublished ? 'Unpublish Report' : 'Publish Report'}
            </Button>
          </div>
        }
      />

      {/* Publication Status Card */}
      <div className={`p-6 rounded-2xl border shadow-xl ${
        isPublished
          ? 'bg-emerald-950/20 border-emerald-800/40 text-emerald-300'
          : 'bg-slate-900 border-slate-800 text-slate-300'
      }`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isPublished ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-400'
            }`}>
              {isPublished ? <CheckCircle2 className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {isPublished
                  ? `Period ${activePeriod} is Published & Publicly Accessible`
                  : `Period ${activePeriod} is in Draft Mode (Private)`}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {isPublished
                  ? `Published on ${new Date(currentSummary.publishedAt || '').toLocaleString()}. Visitors can inspect metrics and download PDF/CSV.`
                  : 'Currently restricted to Super Admin. Public visitors attempting to download this statement will receive an HTTP 403 Forbidden.'}
              </p>
            </div>
          </div>

          <Button
            variant={isPublished ? 'outline' : 'primary'}
            size="sm"
            onClick={() => setConfirmPublishOpen(true)}
          >
            {isPublished ? 'Revert to Draft' : 'Publish to Public Portal'}
          </Button>
        </div>
      </div>

      {/* Report Summary Preview */}
      <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
              Statement Audit Preview
            </span>
            <h3 className="text-xl font-extrabold text-slate-100">
              Institutional Spend Audit &bull; {activePeriod}
            </h3>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-400 block">Total Statement Total</span>
            <CurrencyDisplay amount={currentSummary.totalExpense} size="xl" className="text-indigo-400" />
          </div>
        </div>

        {/* Detailed Breakdown */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Hostel Accommodation Charge
            </span>
            <CurrencyDisplay amount={currentSummary.hostelAccommodationFee} size="lg" />
            <p className="text-[11px] text-slate-400">
              ₹2,600 baseline rate snapshot &bull; Status: {currentSummary.hostelFeeStatus}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Hostel Mess Dining Charges
            </span>
            <CurrencyDisplay amount={currentSummary.totalMessExpense} size="lg" className="text-emerald-400" />
            <p className="text-[11px] text-slate-400">
              Mode: {currentSummary.messBillingMode === 'fixed' ? 'Fixed Monthly Plan' : 'Per-Meal Dynamic Attendance'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-2">
            <span className="text-slate-500 block uppercase tracking-wider text-[10px]">
              Outside Living & Food Spend
            </span>
            <CurrencyDisplay amount={currentSummary.totalOutsideExpense} size="lg" className="text-amber-400" />
            <p className="text-[11px] text-slate-400">
              Itemized categorized student expenditures
            </p>
          </div>
        </div>

        {/* Export Buttons */}
        <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
          <Button
            variant="outline"
            size="sm"
            iconLeft={<FileSpreadsheet className="w-4 h-4 text-emerald-400" />}
            onClick={() => downloadCSV(activePeriod)}
          >
            Export Complete CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Printer className="w-4 h-4" />}
            onClick={() => downloadPDF(activePeriod)}
          >
            Generate Verified PDF
          </Button>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmPublishOpen}
        onClose={() => setConfirmPublishOpen(false)}
        onConfirm={handleTogglePublish}
        title={isPublished ? 'Unpublish Monthly Report' : 'Publish Monthly Report'}
        message={
          isPublished
            ? `Setting ${activePeriod} back to draft will remove it from the public dashboard and restrict PDF/CSV downloads to Super Admins only.`
            : `Publishing ${activePeriod} will make its aggregated statement immediately visible to public visitors and students.`
        }
        confirmLabel={isPublished ? 'Confirm Unpublish' : 'Publish Now'}
        variant={isPublished ? 'danger' : 'primary'}
      />
    </div>
  );
};
