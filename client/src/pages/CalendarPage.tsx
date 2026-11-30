import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Lock,
  Split,
  IndianRupee,
  Check,
  X as XIcon,
  Minus,
} from 'lucide-react';
import { MealDayView, MealParticipationStatus, MealType } from '../types';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeDomainEvents } from '../lib/socket';
import { addMonths, formatPaise, formatPlateUnits, getCurrentMonthIST, getTodayIST, paiseToRupeeInput, rupeeInputToPaise, UNITS_PER_PLATE } from '../utils/plates';
import { PlateSharingModal } from '../components/mess/PlateSharingModal';
import { PwaStatusBanners } from '../components/pwa/PwaStatusBanners';
import { VoiceCommandBar } from '../components/features/VoiceCommandBar';
import { ParsedVoiceAction } from '../utils/voiceCommandParser';

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'snacks', 'dinner'];

export const CalendarPage: React.FC = () => {
  const { isAuthenticated, isSuperAdmin } = useAuth();
  const [month, setMonth] = useState<string>(getCurrentMonthIST());
  const [days, setDays] = useState<MealDayView[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIST());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [plateModal, setPlateModal] = useState<{
    day: MealDayView;
    mealType: MealType;
  } | null>(null);

  const [priceModal, setPriceModal] = useState<{
    day: MealDayView;
    mealType: MealType;
    rupees: string;
    reason: string;
  } | null>(null);

  const fetchCalendar = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<{
        success: boolean;
        data: { month: string; today: string; days: MealDayView[] };
      }>(`/meal-days/calendar/${month}`);
      if (res.success && res.data?.days) {
        setDays(res.data.days);
        if (!res.data.days.some((d) => d.date === selectedDate) && res.data.days.length > 0) {
          const todayMatch = res.data.days.find((d) => d.date === res.data.today);
          setSelectedDate(todayMatch?.date ?? res.data.days[0].date);
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load meal calendar.');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    void fetchCalendar();
  }, [fetchCalendar]);

  useRealtimeDomainEvents(['meal:updated', 'settlement:updated'], () => {
    void fetchCalendar();
  });

  const selectedDay = days.find((d) => d.date === selectedDate) ?? null;

  const handleToggleStatus = async (
    day: MealDayView,
    mealType: MealType,
    memberId: string,
    currentStatus: MealParticipationStatus
  ) => {
    const nextStatus = currentStatus === 'taking' ? 'skip' : 'taking';
    setError(null);
    setActionNotice(null);
    try {
      await apiClient.patch(`/meal-days/${day.date}`, {
        mealType,
        memberId,
        status: nextStatus,
        expectedRevision: day.revision,
      });
      await fetchCalendar();
    } catch (err: any) {
      setError(err?.message || 'Unable to update meal status.');
    }
  };

  const handleSavePriceOverride = async () => {
    if (!priceModal) return;
    setError(null);
    try {
      await apiClient.put(
        `/meal-days/${priceModal.day.date}/${priceModal.mealType}/price`,
        {
          pricePaise: rupeeInputToPaise(priceModal.rupees),
          reason: priceModal.reason.trim() || 'Daily menu price adjustment',
        }
      );
      setPriceModal(null);
      setActionNotice('Daily meal price override saved.');
      await fetchCalendar();
    } catch (err: any) {
      setError(err?.message || 'Failed to update meal price.');
    }
  };

  const handleClearPriceOverride = async () => {
    if (!priceModal) return;
    try {
      await apiClient.delete(`/meal-days/${priceModal.day.date}/${priceModal.mealType}/price`);
      setPriceModal(null);
      setActionNotice('Reverted to monthly default rate.');
      await fetchCalendar();
    } catch (err: any) {
      setError(err?.message || 'Failed to revert meal price.');
    }
  };

  const handleVoiceCommand = async (actions: ParsedVoiceAction[], targetDateStr: string) => {
    setError(null);
    setActionNotice(null);
    const targetDay = days.find((d) => d.date === targetDateStr) ?? selectedDay;
    const summaries: string[] = [];

    for (const action of actions) {
      if (action.kind === 'meal') {
        if (targetDay && targetDay.participantOrder.length > 0 && targetDay.permissions.canConfigureAllocation) {
          const participants = targetDay.participantOrder;
          const totalPlates =
            action.splitPersons === 3
              ? 2
              : Math.max(1, Math.min(4, Math.ceil(action.plates)));
          const targetTotalUnits = Math.min(24, Math.round(action.plates * action.splitPersons * UNITS_PER_PLATE));
          const count = action.splitPersons > 1 ? Math.min(action.splitPersons, participants.length) : 1;
          const memberUnits: Record<string, number> = {};
          const perMemberUnits = count > 0 ? Math.max(2, Math.round(targetTotalUnits / count)) : 6;
          participants.forEach((id, idx) => {
            memberUnits[id] = idx < count ? perMemberUnits : 0;
          });

          await apiClient.put(`/meal-days/${targetDateStr}/${action.mealType}/allocation`, {
            mode: action.splitPersons > 1 ? 'shared' : 'individual',
            totalPlates,
            memberUnits,
          });
        } else {
          await apiClient.post('/admin/mess/meals', {
            billingPeriod: targetDateStr.slice(0, 7),
            date: targetDateStr,
            mealType: action.mealType,
            ratePaise: action.ratePaise,
            attended: true,
            notes: `Voice entry: ${action.summary}`,
          });
        }
        summaries.push(action.summary);
      } else {
        await apiClient.post('/admin/outside-expenses', {
          title: action.title,
          amountPaise: action.amountPaise,
          category: action.category,
          date: targetDateStr,
          billingPeriod: targetDateStr.slice(0, 7),
          paymentMethod: action.paymentMethod,
          notes: 'Voice entry',
        });
        summaries.push(action.summary);
      }
    }

    setActionNotice(`Voice command logged (${targetDateStr}): ${summaries.join(' · ')}`);
    await fetchCalendar();
  };

  const monthTotalPaise = days.reduce((sum, d) => sum + (d.dayTotalCostPaise || 0), 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PwaStatusBanners />

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium tracking-tight text-neutral-900">
            Daily meal calendar
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Track daily participation across members, configure 6-unit plate sharing, and inspect split charges.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth((m) => addMonths(m, -1))}
            className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-50"
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
          </button>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-sm font-medium text-neutral-900 tabular-nums"
          />
          <button
            type="button"
            onClick={() => setMonth((m) => addMonths(m, 1))}
            className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-50"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {actionNotice && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionNotice}
        </div>
      )}

      {isAuthenticated && (
        <div className="mb-6">
          <VoiceCommandBar
            selectedDate={selectedDate}
            mealRates={{
              breakfast: (selectedDay?.meals.breakfast?.pricePaise ?? 5000) / 100,
              lunch: (selectedDay?.meals.lunch?.pricePaise ?? 7000) / 100,
              snacks: (selectedDay?.meals.snacks?.pricePaise ?? 2500) / 100,
              dinner: (selectedDay?.meals.dinner?.pricePaise ?? 7000) / 100,
            }}
            onExecuteActions={handleVoiceCommand}
          />
        </div>
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <div className="text-xs font-medium text-neutral-500">Month total mess spend</div>
          <div className="mt-1 text-2xl font-medium text-neutral-900 tabular-nums">
            {formatPaise(monthTotalPaise)}
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <div className="text-xs font-medium text-neutral-500">Edit window policy</div>
          <div className="mt-1 text-sm font-medium text-neutral-900">
            {!isAuthenticated
              ? 'Read-only public view'
              : isSuperAdmin
              ? 'Super Admin (any open-month date)'
              : 'Today-only member/admin window (Asia/Kolkata)'}
          </div>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <div className="text-xs font-medium text-neutral-500">Selected day</div>
          <div className="mt-1 flex items-center justify-between text-sm font-medium text-neutral-900 tabular-nums">
            <span>{selectedDate}</span>
            <span>{formatPaise(selectedDay?.dayTotalCostPaise ?? 0)}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-neutral-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-neutral-900 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
              Days in {month}
            </h2>
            {loading && <span className="text-xs text-neutral-500">Syncing...</span>}
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
            {days.map((day) => {
              const isSelected = day.date === selectedDate;
              const isToday = day.date === day.today;
              const takingCount = MEAL_ORDER.reduce((acc, m) => {
                const st = day.meals[m]?.statuses ?? {};
                return acc + Object.values(st).filter((v) => v === 'taking').length;
              }, 0);

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  className={`flex flex-col items-start rounded-lg border p-2 text-left transition-colors ${
                    isSelected
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 bg-neutral-50 text-neutral-900 hover:bg-neutral-100'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-medium tabular-nums">{day.date.slice(8, 10)}</span>
                    {isToday && (
                      <span
                        className={`rounded px-1 text-[10px] font-medium ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-neutral-200 text-neutral-800'
                        }`}
                      >
                        Today
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-1 text-[11px] tabular-nums ${
                      isSelected ? 'text-neutral-200' : 'text-neutral-600'
                    }`}
                  >
                    {formatPaise(day.dayTotalCostPaise, false)}
                  </div>
                  <div
                    className={`text-[10px] tabular-nums ${
                      isSelected ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    {takingCount} marks
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {!selectedDay ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
              Select a date to view and update meal attendance.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-5 py-3.5">
                <div>
                  <div className="text-sm font-medium text-neutral-900 tabular-nums">
                    {selectedDay.date}
                  </div>
                  <div className="text-xs text-neutral-500">
                    {selectedDay.participantOrder.length} eligible student
                    {selectedDay.participantOrder.length === 1 ? '' : 's'} · Revision {selectedDay.revision}
                  </div>
                </div>
                {selectedDay.isMonthClosed && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700">
                    <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                    Month closed
                  </span>
                )}
              </div>

              {MEAL_ORDER.map((mealType) => {
                const slot = selectedDay.meals[mealType];
                if (!slot) return null;
                return (
                  <div key={mealType} className="rounded-xl border border-neutral-200 bg-white p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium capitalize text-neutral-900">
                            {mealType}
                          </span>
                          {slot.priceOverride && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 border border-amber-200">
                              Custom rate
                            </span>
                          )}
                          {slot.customAllocation && (
                            <span className="rounded bg-neutral-100 px-1.5 py-0.5 text-[11px] font-medium text-neutral-800 border border-neutral-200">
                              Custom plate share
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                          Rate: {formatPaise(slot.pricePaise)} / plate · Total:{' '}
                          <span className="font-medium text-neutral-900">
                            {formatPaise(slot.cost.baseTotalPaise)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {selectedDay.permissions.canConfigurePrice && (
                          <button
                            type="button"
                            onClick={() =>
                              setPriceModal({
                                day: selectedDay,
                                mealType,
                                rupees: paiseToRupeeInput(slot.pricePaise),
                                reason: slot.priceOverride?.reason || '',
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            <IndianRupee className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Rate
                          </button>
                        )}
                        {selectedDay.permissions.canConfigureAllocation && (
                          <button
                            type="button"
                            onClick={() => setPlateModal({ day: selectedDay, mealType })}
                            className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                          >
                            <Split className="w-3.5 h-3.5" strokeWidth={1.5} />
                            Plate sharing
                          </button>
                        )}
                      </div>
                    </div>

                    {selectedDay.participantOrder.length === 0 ? (
                      <div className="py-2 text-xs text-neutral-500">
                        No students registered for {selectedDay.date}. Add students in User & Roster Admin.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {selectedDay.participantOrder.map((memberId) => {
                          const status = slot.statuses[memberId] ?? 'not_set';
                          const units = slot.cost.memberUnits[memberId] ?? 0;
                          const amountPaise = slot.cost.memberAmountsPaise[memberId] ?? 0;
                          const canToggle =
                            selectedDay.permissions.editableMemberIds.includes(memberId);

                          return (
                            <div
                              key={memberId}
                              className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50/70 px-3 py-2"
                            >
                              <div>
                                <div className="text-sm font-medium text-neutral-900">
                                  {selectedDay.participantNames[memberId] || memberId}
                                </div>
                                <div className="text-[11px] text-neutral-600 tabular-nums">
                                  {formatPlateUnits(units)} plate · {formatPaise(amountPaise)}
                                </div>
                              </div>

                              <button
                                type="button"
                                disabled={!canToggle}
                                onClick={() =>
                                  handleToggleStatus(selectedDay, mealType, memberId, status)
                                }
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                                  status === 'taking'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : status === 'skip'
                                    ? 'border-neutral-200 bg-white text-neutral-500'
                                    : 'border-neutral-200 bg-white text-neutral-600'
                                } ${!canToggle ? 'opacity-60 cursor-not-allowed' : 'hover:border-neutral-400'}`}
                              >
                                {status === 'taking' ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                                    Taking
                                  </>
                                ) : status === 'skip' ? (
                                  <>
                                    <XIcon className="w-3.5 h-3.5" strokeWidth={1.5} />
                                    Skipped
                                  </>
                                ) : (
                                  <>
                                    <Minus className="w-3.5 h-3.5" strokeWidth={1.5} />
                                    Not set
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </div>

      {plateModal && (
        <PlateSharingModal
          date={plateModal.day.date}
          mealType={plateModal.mealType}
          slot={plateModal.day.meals[plateModal.mealType]}
          participantOrder={plateModal.day.participantOrder}
          participantNames={plateModal.day.participantNames}
          expectedRevision={plateModal.day.revision}
          onClose={() => setPlateModal(null)}
          onSaved={() => {
            setActionNotice('Plate sharing updated.');
            void fetchCalendar();
          }}
        />
      )}

      {priceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-neutral-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
              <h3 className="text-sm font-medium text-neutral-900">
                Override {priceModal.mealType} price ({priceModal.day.date})
              </h3>
              <button
                type="button"
                onClick={() => setPriceModal(null)}
                className="rounded p-1 text-neutral-500 hover:bg-neutral-100"
              >
                <XIcon className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="space-y-3 p-5">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Price per plate (INR)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={priceModal.rupees}
                  onChange={(e) =>
                    setPriceModal((prev) => (prev ? { ...prev, rupees: e.target.value } : null))
                  }
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Reason</label>
                <input
                  type="text"
                  value={priceModal.reason}
                  onChange={(e) =>
                    setPriceModal((prev) => (prev ? { ...prev, reason: e.target.value } : null))
                  }
                  placeholder="Special menu, guest meal, etc."
                  className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-neutral-200 bg-neutral-50 px-5 py-3 rounded-b-xl">
              {priceModal.day.meals[priceModal.mealType].priceOverride ? (
                <button
                  type="button"
                  onClick={handleClearPriceOverride}
                  className="rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                >
                  Revert to default
                </button>
              ) : (
                <div />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPriceModal(null)}
                  className="rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePriceOverride}
                  className="rounded-md bg-neutral-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
                >
                  Save rate
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarPage;
