import React, { useCallback, useEffect, useState } from 'react';
import {
  Building2,
  User,
  BedDouble,
  IndianRupee,
  Calendar,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useDemoData } from '../../context/DemoDataContext';
import { useRealtimeDomainEvents } from '../../lib/socket';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { RoomRecord, StudentRecord } from '../../types';
import { formatINR } from '../../utils/currency';

const DEFAULT_HOSTEL_NAME = 'Ahilya Sadan, Dayal Residency, Lucknow';
const DEFAULT_RESIDENT_NAME = 'Nikhil Agrahari';
const DEFAULT_ROOM_LABEL = 'Payable Room';
const DEFAULT_MONTHLY_FEE = 2600;
const DEFAULT_JOINED_ON = '2026-12-01';

export const AdminStaysPage: React.FC = () => {
  const { isSuperAdmin } = useAuth();
  const { appSettings, updateAppSettings } = useDemoData();

  const [stays, setStays] = useState<any[]>([]);
  const [primaryStudentId, setPrimaryStudentId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [systemRevision, setSystemRevision] = useState<number | undefined>(undefined);

  const [hostelName, setHostelName] = useState<string>(
    appSettings.hostelName || DEFAULT_HOSTEL_NAME
  );
  const [residentName, setResidentName] = useState<string>(DEFAULT_RESIDENT_NAME);
  const [roomLabel, setRoomLabel] = useState<string>(DEFAULT_ROOM_LABEL);
  const [monthlyFee, setMonthlyFee] = useState<string>(
    String(appSettings.defaultHostelFee || DEFAULT_MONTHLY_FEE)
  );
  const [joinedOn, setJoinedOn] = useState<string>(DEFAULT_JOINED_ON);
  const [stayStatus, setStayStatus] = useState<string>('ACTIVE');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [stayRes, stRes, rRes, sysRes] = await Promise.all([
        apiClient.get<{ success: boolean; data: any[] }>('/stays').catch(() => null),
        apiClient.get<{ success: boolean; data: StudentRecord[] }>('/students').catch(() => null),
        apiClient.get<{ success: boolean; data: RoomRecord[] }>('/room-fees/rooms').catch(() => null),
        apiClient.get<{ success: boolean; data: any }>('/settings/system').catch(() => null),
      ]);

      const stayList = stayRes?.success && stayRes.data ? stayRes.data : [];
      const studentList = stRes?.success && stRes.data ? stRes.data : [];
      const roomList = rRes?.success && rRes.data ? rRes.data : [];
      const sysData = sysRes?.success ? sysRes.data : null;

      setStays(stayList);
      setRooms(roomList);

      const activeStay =
        stayList.find((s: any) => s.status === 'ACTIVE') ?? stayList[0] ?? null;
      const primaryStudent =
        studentList.find((s) => s.studentId === activeStay?.memberId) ??
        studentList[0] ??
        null;
      setPrimaryStudentId(primaryStudent?.studentId ?? null);
      const primaryRoom =
        roomList.find((r) => r.roomId === (activeStay?.currentRoomId || activeStay?.initialRoomId)) ??
        roomList[0] ??
        null;

      if (sysData) {
        if (typeof sysData.revision === 'number') setSystemRevision(sysData.revision);
        if (sysData.hostelName) setHostelName(sysData.hostelName);
        if (typeof sysData.defaultHostelFeePaise === 'number') {
          setMonthlyFee(String(Math.round(sysData.defaultHostelFeePaise / 100)));
        }
      }

      if (primaryStudent?.displayName) {
        setResidentName(primaryStudent.displayName);
      }
      if (primaryRoom?.roomNumber) {
        setRoomLabel(primaryRoom.roomNumber);
      }
      if (activeStay?.joinedOn) {
        setJoinedOn(activeStay.joinedOn);
      }
      if (activeStay?.status) {
        setStayStatus(activeStay.status);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useRealtimeDomainEvents(['stay:updated', 'room-fees:updated', 'hostel-fees:updated'], () => {
    void loadAll();
  });

  const handleSaveDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFee = Number(monthlyFee);
    if (!Number.isFinite(numericFee) || numericFee < 0) {
      setFeedback({ type: 'error', message: 'Enter a valid monthly room fee in INR.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      const trimmedHostel = hostelName.trim() || DEFAULT_HOSTEL_NAME;
      const trimmedRoom = roomLabel.trim() || DEFAULT_ROOM_LABEL;
      const feePaise = Math.round(numericFee * 100);

      if (isSuperAdmin) {
        const res = await apiClient.patch<{ success: boolean; data: any }>('/settings/system', {
          institutionName: trimmedHostel,
          hostelName: trimmedHostel,
          defaultHostelFeePaise: feePaise,
          expectedRevision: systemRevision,
        });
        if (res?.data && typeof res.data.revision === 'number') {
          setSystemRevision(res.data.revision);
        }

        if (primaryStudentId && residentName.trim()) {
          await apiClient.patch(`/students/${primaryStudentId}`, {
            displayName: residentName.trim(),
            reason: 'Updated personal resident profile',
          });
        }

        const primaryRoom = rooms[0];
        if (primaryRoom?.roomId) {
          await apiClient.patch(`/room-fees/rooms/${primaryRoom.roomId}`, {
            roomNumber: trimmedRoom,
            roomLabel: trimmedHostel,
          });
        }
      }

      updateAppSettings({
        hostelName: trimmedHostel,
        institutionName: trimmedHostel,
        defaultHostelFee: numericFee,
      });

      setFeedback({
        type: 'success',
        message: 'Personal hostel stay details updated successfully.',
      });
      await loadAll();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to save hostel stay details.',
      });
    } finally {
      setSaving(false);
    }
  };

  const activeStay = stays.find((s) => s.status === 'ACTIVE') ?? stays[0] ?? null;
  const displayFee = Number.isFinite(Number(monthlyFee)) ? Number(monthlyFee) : DEFAULT_MONTHLY_FEE;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hostel stay profile"
        description="Personal residence details and monthly payable room baseline."
        actions={
          <Button
            variant="outline"
            size="sm"
            iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.5} />}
            onClick={() => void loadAll()}
          >
            Refresh
          </Button>
        }
      />

      {feedback && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" strokeWidth={1.5} />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" strokeWidth={1.5} />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Personal Hostel Stay Summary Card */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-neutral-200">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                {stayStatus === 'ACTIVE' ? 'Active stay' : stayStatus}
              </span>
              <span className="text-xs text-neutral-500 font-mono tabular-nums">
                Since {joinedOn}
              </span>
            </div>
            <h2 className="text-xl font-semibold text-neutral-900 tracking-tight">
              {hostelName || DEFAULT_HOSTEL_NAME}
            </h2>
            <p className="text-xs text-neutral-600">
              Resident: <span className="font-medium text-neutral-900">{residentName || DEFAULT_RESIDENT_NAME}</span> · {roomLabel || DEFAULT_ROOM_LABEL}
            </p>
          </div>

          <div className="sm:text-right">
            <span className="text-xs text-neutral-500 block">Monthly room fee</span>
            <span className="text-2xl font-semibold text-neutral-900 font-mono tabular-nums">
              {formatINR(displayFee)}
            </span>
            <span className="text-[11px] text-neutral-500 block">
              Payable room · Monthly cycle
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <User className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              <span>Resident</span>
            </div>
            <div className="text-sm font-medium text-neutral-900">
              {residentName || DEFAULT_RESIDENT_NAME}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <Building2 className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              <span>Hostel residence</span>
            </div>
            <div className="text-sm font-medium text-neutral-900">
              {hostelName || DEFAULT_HOSTEL_NAME}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <BedDouble className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              <span>Accommodation type</span>
            </div>
            <div className="text-sm font-medium text-neutral-900">
              {roomLabel || DEFAULT_ROOM_LABEL}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <IndianRupee className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              <span>Monthly payable fee</span>
            </div>
            <div className="text-sm font-semibold text-neutral-900 font-mono tabular-nums">
              {formatINR(displayFee)} / month
            </div>
          </div>
        </div>
      </div>

      {/* Edit Stay Metadata Form */}
      <form
        onSubmit={handleSaveDetails}
        className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-5"
      >
        <div>
          <h3 className="text-base font-medium text-neutral-900">
            Update residence &amp; room details
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            Applied to monthly hostel accommodation tracking and internal statements.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Hostel residence & address"
            type="text"
            value={hostelName}
            onChange={(e) => setHostelName(e.target.value)}
            placeholder={DEFAULT_HOSTEL_NAME}
            required
          />
          <Input
            label="Resident full name"
            type="text"
            value={residentName}
            onChange={(e) => setResidentName(e.target.value)}
            placeholder={DEFAULT_RESIDENT_NAME}
            required
          />
          <Input
            label="Room tier / label"
            type="text"
            value={roomLabel}
            onChange={(e) => setRoomLabel(e.target.value)}
            placeholder={DEFAULT_ROOM_LABEL}
            required
          />
          <Input
            label="Monthly room fee (INR)"
            type="number"
            min="0"
            value={monthlyFee}
            onChange={(e) => setMonthlyFee(e.target.value)}
            required
          />
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-neutral-200">
          <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
            <Calendar className="w-4 h-4 text-neutral-500" strokeWidth={1.5} />
            Check-in date: <span className="font-mono tabular-nums text-neutral-800">{joinedOn}</span>
          </span>
          <Button
            type="submit"
            variant="primary"
            size="sm"
            iconLeft={<Save className="w-4 h-4" strokeWidth={1.5} />}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save stay details'}
          </Button>
        </div>
      </form>

      {/* Active Stay Record Timeline */}
      {activeStay?.auditTrail && activeStay.auditTrail.length > 0 && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-medium text-neutral-900">Stay log</h3>
          <div className="divide-y divide-neutral-100">
            {activeStay.auditTrail.map((entry: any, idx: number) => (
              <div key={idx} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                <span className="text-neutral-800">
                  {entry.note || entry.event}
                </span>
                <span className="text-neutral-500 font-mono tabular-nums shrink-0">
                  {entry.timestamp ? new Date(entry.timestamp).toLocaleDateString() : joinedOn}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminStaysPage;
