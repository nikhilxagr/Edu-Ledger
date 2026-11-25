import React, { useCallback, useEffect, useState } from 'react';
import {
  UserPlus,
  Archive,
  RotateCcw,
  KeyRound,
  Users,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { StudentRecord } from '../../types';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { getTodayIST } from '../../utils/plates';

interface SafeUserRow {
  _id?: string;
  id?: string;
  email: string;
  displayName?: string;
  fullName?: string;
  role: string;
  status: string;
  memberId?: string | null;
}

export const StudentRosterPanel: React.FC<{ onUsersChanged?: () => void }> = ({
  onUsersChanged,
}) => {
  const { isSuperAdmin } = useAuth();
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [users, setUsers] = useState<SafeUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  // Add Student state
  const [newName, setNewName] = useState('');
  const [newJoinedOn, setNewJoinedOn] = useState(getTodayIST());
  const [newNotes, setNewNotes] = useState('');

  // Provision Login Account state
  const [provName, setProvName] = useState('');
  const [provEmail, setProvEmail] = useState('');
  const [provPassword, setProvPassword] = useState('');
  const [provRole, setProvRole] = useState<'member' | 'admin' | 'public_user'>('member');
  const [provMemberId, setProvMemberId] = useState('');

  // Reset Password state
  const [resetUserId, setResetUserId] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, uRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: StudentRecord[] }>(
          '/students?includeArchived=true'
        ),
        apiClient.get<{ success: boolean; data: { users: SafeUserRow[] } }>(
          '/admin/users?limit=100'
        ),
      ]);
      if (sRes.success && sRes.data) setStudents(sRes.data);
      if (uRes.success && uRes.data?.users) setUsers(uRes.data.users);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to load student roster.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/students', {
        displayName: newName.trim(),
        joinedOn: newJoinedOn,
        notes: newNotes.trim(),
      });
      setNewName('');
      setNewNotes('');
      setFeedback({ type: 'success', message: 'Student registered in household roster.' });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to register student.' });
    }
  };

  const handleArchiveToggle = async (student: StudentRecord) => {
    setFeedback(null);
    try {
      if (student.status === 'active') {
        await apiClient.post(`/students/${student.studentId}/archive`, {
          archivedOn: getTodayIST(),
        });
        setFeedback({ type: 'success', message: `${student.displayName} archived.` });
      } else {
        await apiClient.post(`/students/${student.studentId}/reactivate`);
        setFeedback({ type: 'success', message: `${student.displayName} reactivated.` });
      }
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Status change failed.' });
    }
  };

  const handleProvisionAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await apiClient.post('/admin/users/provision', {
        displayName: provName.trim(),
        email: provEmail.trim(),
        password: provPassword,
        role: provRole,
        memberId: provMemberId || undefined,
      });
      setProvName('');
      setProvEmail('');
      setProvPassword('');
      setProvMemberId('');
      setFeedback({ type: 'success', message: 'Login account provisioned successfully.' });
      await loadData();
      onUsersChanged?.();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to provision account.' });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetUserId) return;
    setFeedback(null);
    try {
      await apiClient.post(`/admin/users/${resetUserId}/reset-password`, {
        newPassword: resetNewPassword,
      });
      setResetNewPassword('');
      setResetUserId('');
      setFeedback({ type: 'success', message: 'Password reset completed and active sessions revoked.' });
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Password reset failed.' });
    }
  };

  const activeStudents = students.filter((s) => s.status === 'active');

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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {isSuperAdmin && (
          <form
            onSubmit={handleAddStudent}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-neutral-900">Register student in roster</h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Aarav Verma"
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Joined on
                </label>
                <input
                  type="date"
                  required
                  value={newJoinedOn}
                  onChange={(e) => setNewJoinedOn(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900 tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Notes (optional)
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Room preference, batch, or notes"
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Add student to roster
            </button>
          </form>
        )}

        {isSuperAdmin && (
          <form
            onSubmit={handleProvisionAccount}
            className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
              <h3 className="text-base font-medium text-neutral-900">
                Provision member or admin login
              </h3>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Full name</label>
                <input
                  type="text"
                  required
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={provEmail}
                  onChange={(e) => setProvEmail(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Initial password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={provPassword}
                  onChange={(e) => setProvPassword(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Role</label>
                <select
                  value={provRole}
                  onChange={(e) => setProvRole(e.target.value as any)}
                  className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
                >
                  <option value="member">Member (linked student)</option>
                  <option value="admin">Admin (operations coordinator)</option>
                  <option value="public_user">Public viewer</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Linked student ID {provRole === 'member' ? '(required for member)' : '(optional)'}
              </label>
              <select
                value={provMemberId}
                required={provRole === 'member'}
                onChange={(e) => setProvMemberId(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
              >
                <option value="">-- Select student --</option>
                {activeStudents.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.displayName} ({s.studentId})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Provision account
            </button>
          </form>
        )}
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="border-b border-neutral-200 px-5 py-4 flex items-center justify-between">
          <div>
            <h3 className="text-base font-medium text-neutral-900">Student roster</h3>
            <p className="text-xs text-neutral-500">
              Date-bounded eligibility determines who appears on each date of the meal calendar.
            </p>
          </div>
          {loading && <span className="text-xs text-neutral-500">Loading...</span>}
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-neutral-200 text-sm">
            <thead className="bg-neutral-50 text-left text-xs font-medium text-neutral-600">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Student ID</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Status</th>
                {isSuperAdmin && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 bg-white">
              {students.map((st) => (
                <tr key={st.studentId}>
                  <td className="px-4 py-3 font-medium text-neutral-900">{st.displayName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-600">{st.studentId}</td>
                  <td className="px-4 py-3 text-neutral-700 tabular-nums">{st.joinedOn}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-medium ${
                        st.status === 'active'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-neutral-200 bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {st.status === 'active' ? 'Active' : `Archived (${st.archivedOn})`}
                    </span>
                  </td>
                  {isSuperAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleArchiveToggle(st)}
                        className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                      >
                        {st.status === 'active' ? (
                          <>
                            <Archive className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Archive
                          </>
                        ) : (
                          <>
                            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Reactivate
                          </>
                        )}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {students.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-sm text-neutral-500">
                    No students registered yet. Add your first student above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isSuperAdmin && (
        <form
          onSubmit={handleResetPassword}
          className="rounded-xl border border-neutral-200 bg-white p-5 space-y-3"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
            <h3 className="text-base font-medium text-neutral-900">
              Reset user password (revokes active sessions)
            </h3>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={resetUserId}
              required
              onChange={(e) => setResetUserId(e.target.value)}
              className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900"
            >
              <option value="">-- Select account --</option>
              {users.map((u) => {
                const uid = u._id || u.id || '';
                return (
                  <option key={uid} value={uid}>
                    {u.displayName || u.fullName || u.email} ({u.role})
                  </option>
                );
              })}
            </select>
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (min 8 chars)"
              value={resetNewPassword}
              onChange={(e) => setResetNewPassword(e.target.value)}
              className="rounded-lg border border-neutral-200 px-3 py-2 text-sm text-neutral-900"
            />
            <button
              type="submit"
              className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Reset password
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
