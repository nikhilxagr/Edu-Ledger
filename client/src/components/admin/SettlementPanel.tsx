import React, { useCallback, useEffect, useState } from 'react';
import { Lock, Unlock, FileDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useRealtimeDomainEvents } from '../../lib/socket';
import { formatPaise } from '../../utils/plates';

export const SettlementPanel: React.FC<{ billingPeriod: string }> = ({ billingPeriod }) => {
  const { isSuperAdmin } = useAuth();
  const [statusData, setStatusData] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadSettlement = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; data: any }>(
        `/settlements/${billingPeriod}`
      );
      if (res.success) setStatusData(res.data);
    } catch {
      // Ignore transient errors
    }
  }, [billingPeriod]);

  useEffect(() => {
    void loadSettlement();
  }, [loadSettlement]);

  useRealtimeDomainEvents(['settlement:updated', 'payment:updated', 'meal:updated'], () => {
    void loadSettlement();
  });

  const handleCloseMonth = async () => {
    setFeedback(null);
    try {
      await apiClient.post(`/settlements/${billingPeriod}/close`);
      setFeedback({ type: 'success', message: `Month ${billingPeriod} settled and closed cleanly.` });
      await loadSettlement();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to close month.' });
    }
  };

  const handleReopenMonth = async () => {
    setFeedback(null);
    try {
      await apiClient.post(`/settlements/${billingPeriod}/reopen`, {
        reason: reason.trim() || 'Super Admin correction',
      });
      setReason('');
      setFeedback({ type: 'success', message: `Month ${billingPeriod} reopened for edits.` });
      await loadSettlement();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Unable to reopen month.' });
    }
  };

  if (!statusData) return null;

  const isClosed = Boolean(statusData.isClosed && statusData.activeSettlement);

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-medium text-neutral-900">
            Monthly mess settlement & lock ({billingPeriod})
          </h3>
          <p className="text-xs text-neutral-500">
            Closing requires every member to have zero remaining and zero overpaid mess balance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isClosed && (
            <>
              <button
                type="button"
                onClick={() =>
                  apiClient.download(
                    `/settlements/${billingPeriod}/statement.csv`,
                    `Settlement-${billingPeriod}.csv`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
              >
                <FileDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                CSV statement
              </button>
              <button
                type="button"
                onClick={() =>
                  apiClient.download(
                    `/settlements/${billingPeriod}/statement.pdf`,
                    `Settlement-${billingPeriod}.pdf`
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
              >
                <FileDown className="w-3.5 h-3.5" strokeWidth={1.5} />
                PDF statement
              </button>
            </>
          )}

          {isSuperAdmin && !isClosed && (
            <button
              type="button"
              disabled={!statusData.canClose}
              onClick={handleCloseMonth}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
              Close month
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-700" strokeWidth={1.5} />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {!isClosed && statusData.blockers?.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div className="font-medium mb-1">Settlement blockers ({statusData.blockers.length})</div>
          <div className="space-y-1">
            {statusData.blockers.map((b: any) => (
              <div key={b.memberId} className="tabular-nums">
                {b.displayName}: {b.status} · Remaining {formatPaise(b.remainingAmountPaise)} · Overpaid{' '}
                {formatPaise(b.overpaidAmountPaise)}
              </div>
            ))}
          </div>
        </div>
      )}

      {isClosed && isSuperAdmin && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-neutral-100">
          <input
            type="text"
            placeholder="Reason for reopening closed month"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="flex-1 rounded-lg border border-neutral-200 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={handleReopenMonth}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-50"
          >
            <Unlock className="w-3.5 h-3.5" strokeWidth={1.5} />
            Reopen month
          </button>
        </div>
      )}
    </div>
  );
};
