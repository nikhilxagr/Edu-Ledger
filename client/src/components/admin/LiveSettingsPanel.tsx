import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Bell, CreditCard, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';

export const LiveSettingsPanel: React.FC = () => {
  const { isSuperAdmin, changePassword } = useAuth();
  const [financialStartDate, setFinancialStartDate] = useState('');
  const [messReceiverName, setMessReceiverName] = useState('');
  const [messUpiId, setMessUpiId] = useState('');
  const [messMobile, setMessMobile] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('21:00');
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadSettings = useCallback(async () => {
    try {
      const [sysRes, remRes, payRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: any }>('/settings/system'),
        apiClient.get<{ success: boolean; data: any }>('/settings/reminders'),
        apiClient.get<{ success: boolean; data: any }>('/payments/settings').catch(() => null),
      ]);
      if (sysRes.success && sysRes.data) {
        setFinancialStartDate(sysRes.data.financialStartDate || '');
      }
      if (remRes.success && remRes.data?.reminders) {
        setReminderEnabled(Boolean(remRes.data.reminders.enabled));
        setReminderTime(remRes.data.reminders.time || '21:00');
      }
      if (payRes?.success && payRes.data) {
        setMessReceiverName(payRes.data.receiverName || '');
        setMessUpiId(payRes.data.upiId || '');
        setMessMobile(payRes.data.receiverMobile || '');
      }
    } catch {
      // Ignore if unauthenticated
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveSystem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.patch('/settings/system', {
        financialStartDate: financialStartDate.trim() || null,
      });
      setFeedback({ type: 'success', message: 'Financial cutover date updated.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to save system boundary.' });
    }
  };

  const handleSaveMessUpi = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.put('/payments/settings', {
        receiverName: messReceiverName.trim(),
        upiId: messUpiId.trim() || null,
        receiverMobile: messMobile.trim() || null,
      });
      setFeedback({ type: 'success', message: 'Mess UPI recipient settings updated.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to save UPI settings.' });
    }
  };

  const handleSaveReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.put('/settings/reminders', {
        reminders: { enabled: reminderEnabled, time: reminderTime },
      });
      setFeedback({ type: 'success', message: 'Reminder schedule updated.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to save reminder settings.' });
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setFeedback({ type: 'success', message: 'Your password was updated successfully.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Password update failed.' });
    }
  };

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
          <button type="button" onClick={() => setFeedback(null)} className="text-xs font-medium">
            Dismiss
          </button>
        </div>
      )}

      {isSuperAdmin && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveSystem}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-neutral-900">Financial start date</h3>
            </div>
            <p className="text-xs text-neutral-500">
              All operational financial entries before this cutover date are blocked automatically.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={financialStartDate}
                onChange={(e) => setFinancialStartDate(e.target.value)}
                className="flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Save boundary
              </button>
            </div>
          </form>

          <form
            onSubmit={handleSaveReminders}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
          >
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-neutral-900">Daily meal reminders</h3>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-sm text-neutral-800">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                />
                Enabled
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
              />
              <button
                type="submit"
                className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
              >
                Save schedule
              </button>
            </div>
          </form>

          <form
            onSubmit={handleSaveMessUpi}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3 lg:col-span-2"
          >
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-neutral-900">Mess UPI payment receiver</h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Receiver display name"
                value={messReceiverName}
                onChange={(e) => setMessReceiverName(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="UPI ID (e.g. mess@upi)"
                value={messUpiId}
                onChange={(e) => setMessUpiId(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                placeholder="Mobile number"
                value={messMobile}
                onChange={(e) => setMessMobile(e.target.value)}
                className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Save mess UPI settings
            </button>
          </form>
        </div>
      )}

      <form
        onSubmit={handleChangeOwnPassword}
        className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3 max-w-2xl"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
          <h3 className="text-base font-medium text-neutral-900">Change my password</h3>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="password"
            required
            placeholder="Current password"
            value={currentPw}
            onChange={(e) => setCurrentPw(e.target.value)}
            className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="New password (min 8 chars)"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
            className="rounded-lg border border-neutral-200 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          Update password
        </button>
      </form>
    </div>
  );
};
