import React, { useCallback, useEffect, useState } from 'react';
import { User, Building2, BedDouble, AlertCircle, CheckCircle2 } from 'lucide-react';
import { StudentRecord } from '../../types';
import { apiClient } from '../../services/apiClient';

export const StudentRosterPanel: React.FC<{ onUsersChanged?: () => void }> = () => {
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const sRes = await apiClient.get<{ success: boolean; data: StudentRecord[] }>('/students');
      if (sRes.success && sRes.data) setStudents(sRes.data);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load personal profile.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const primaryStudent = students[0];

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-700" strokeWidth={1.5} />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
          <h3 className="text-base font-medium text-neutral-900">Personal ledger owner</h3>
        </div>
        {loading ? (
          <div className="text-xs text-neutral-500">Loading profile...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
              <span className="text-neutral-500 block">Resident</span>
              <span className="text-sm font-medium text-neutral-900">
                {primaryStudent?.displayName || 'Nikhil Agrahari'}
              </span>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
              <span className="text-neutral-500 inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                Hostel
              </span>
              <span className="text-sm font-medium text-neutral-900 block">
                Ahilya Sadan, Dayal Residency, Lucknow
              </span>
            </div>
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3.5 space-y-1">
              <span className="text-neutral-500 inline-flex items-center gap-1">
                <BedDouble className="w-3.5 h-3.5" strokeWidth={1.5} />
                Room plan
              </span>
              <span className="text-sm font-medium text-neutral-900 block tabular-nums">
                Payable Room · ₹2,600/mo
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
