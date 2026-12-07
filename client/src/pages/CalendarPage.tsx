import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
  Coffee,
  Moon,
  Trash2,
} from 'lucide-react';
import { MealDayView, MealParticipationStatus, MealSlotCostView, MealSlotView, MealType } from '../types';
import { apiClient } from '../services/apiClient';
import { useAuth } from '../context/AuthContext';
import { useRealtimeDomainEvents } from '../lib/socket';
import {
  addMonths,
  formatPaise,
  formatPlateUnits,
  getCurrentMonthIST,
  getTodayIST,
  paiseToRupeeInput,
  rupeeInputToPaise,
  UNITS_PER_PLATE,
} from '../utils/plates';
import { PlateSharingModal } from '../components/mess/PlateSharingModal';
import { PwaStatusBanners } from '../components/pwa/PwaStatusBanners';
import { VoiceCommandBar } from '../components/features/VoiceCommandBar';
import { ParsedVoiceAction } from '../utils/voiceCommandParser';
import { queryKeys } from '../lib/queryClient';
import {
  fetchMealCalendar,
  fetchPublicOverview,
  getInitialMealCalendar,
  getInitialPublicOverview,
} from '../lib/ledgerQueries';

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'snacks', 'dinner'];

function shiftIsoDate(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function buildFallbackMonthDays(month: string, todayStr: string): MealDayView[] {
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const emptyCost: MealSlotCostView = {
    pricePaise: 0,
    baseTotalPaise: 0,
    totalPlates: 0,
    totalUnits: 0,
    memberUnits: {},
    memberAmountsPaise: {},
  };
  const makeSlot = (mealType: MealType): MealSlotView => ({
    mealType,
    statuses: {},
    customAllocation: null,
    effectiveAllocation: { mode: 'individual', totalPlates: 0, memberUnits: {} },
    pricePaise: 0,
    defaultPricePaise: 0,
    priceOverride: null,
    cost: emptyCost,
  });

  const out: MealDayView[] = [];
  for (let d = 1; d <= daysInMonth; d += 1) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    out.push({
      date,
      billingPeriod: month,
      today: todayStr,
      isMonthClosed: false,
      revision: 0,
      participantOrder: [],
      participantNames: {},
      meals: {
        breakfast: makeSlot('breakfast'),
        lunch: makeSlot('lunch'),
        snacks: makeSlot('snacks'),
        dinner: makeSlot('dinner'),
      },
      dayTotalCostPaise: 0,
      permissions: {
        canEdit: false,
        canConfigureAllocation: false,
        canConfigurePrice: false,
        editableMemberIds: [],
      },
    });
  }
  return out;
}

interface PersonalMealRecord {
  _id: string;
  billingPeriod: string;
  date: string;
  mealType: MealType;
  ratePaise: number;
  attended: boolean;
  costPaise: number;
  isChargeable: boolean;
  notes?: string;
}

interface DayMealBreakdownSummary {
  breakfastPaise: number;
  breakfastCount: number;
  dinnerPaise: number;
  dinnerCount: number;
  otherPaise: number;
  otherCount: number;
  totalPaise: number;
  mealCount: number;
}

interface PublicMealBreakdown {
  breakfastPaise: number;
  breakfastCount: number;
  lunchPaise: number;
  lunchCount: number;
  snacksPaise: number;
  snacksCount: number;
  dinnerPaise: number;
  dinnerCount: number;
  byDate: Record<string, DayMealBreakdownSummary>;
}

export const CalendarPage: React.FC = () => {
  const { isAdmin, isSuperAdmin } = useAuth();
  const queryClient = useQueryClient();
  const currentMonth = getCurrentMonthIST();
  const [month, setMonth] = useState<string>(currentMonth);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIST());
  const [savingPersonal, setSavingPersonal] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const today = getTodayIST();
  const monthMinDate = `${month}-01`;
  const [selYear, selMon] = month.split('-').map(Number);
  const daysInSelectedMonth = new Date(Date.UTC(selYear, selMon, 0)).getUTCDate();
  const monthEndStr = `${month}-${String(daysInSelectedMonth).padStart(2, '0')}`;
  const monthMaxDate = month >= currentMonth ? today : monthEndStr;

  useEffect(() => {
    if (!isAdmin) {
      if (month !== currentMonth) setMonth(currentMonth);
      if (selectedDate.slice(0, 7) !== currentMonth || selectedDate > today) {
        setSelectedDate(today);
      }
    } else if (selectedDate > today) {
      setSelectedDate(today);
    }
  }, [isAdmin, month, currentMonth, selectedDate, today]);

  // Manual personal meal entry states for Selected Day (Morning/Breakfast & Dinner)
  const [breakfastPrice, setBreakfastPrice] = useState<string>('50');
  const [breakfastNote, setBreakfastNote] = useState<string>('Morning breakfast');
  const [dinnerPrice, setDinnerPrice] = useState<string>('70');
  const [dinnerNote, setDinnerNote] = useState<string>('Dinner meal');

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

  const cachedCalendar = getInitialMealCalendar(month, isAdmin);
  const calendarQuery = useQuery({
    queryKey: queryKeys.mealCalendar(month, isAdmin),
    queryFn: () => fetchMealCalendar(month, isAdmin),
    initialData: cachedCalendar?.data,
    initialDataUpdatedAt: cachedCalendar?.updatedAt,
    retry: 0,
  });

  const adminMealsQuery = useQuery({
    queryKey: queryKeys.adminMeals(month),
    queryFn: async () => {
      const res = await apiClient.get<{ success: boolean; data: { records: PersonalMealRecord[] } }>(
        `/admin/mess/meals?billingPeriod=${month}`
      );
      return res.data?.records ?? [];
    },
    enabled: isAdmin,
  });

  const cachedOverview = getInitialPublicOverview(month, false);
  const publicOverviewQuery = useQuery({
    queryKey: queryKeys.publicOverview(month, false),
    queryFn: () => fetchPublicOverview(month, false),
    enabled: !isAdmin,
    initialData: cachedOverview?.data,
    initialDataUpdatedAt: cachedOverview?.updatedAt,
  });

  const fallbackDays = useMemo(() => buildFallbackMonthDays(month, today), [month, today]);
  const days = calendarQuery.data?.days ?? fallbackDays;
  const personalMeals = isAdmin ? adminMealsQuery.data ?? [] : [];
  const publicMealBreakdown: PublicMealBreakdown | null = !isAdmin
    ? ((publicOverviewQuery.data?.mealBreakdown as PublicMealBreakdown | undefined) ?? null)
    : null;

  const publicDailyMessMap = useMemo(() => {
    const map: Record<string, number> = {};
    if (!isAdmin && publicOverviewQuery.data?.charts?.dailyTrend) {
      for (const item of publicOverviewQuery.data.charts.dailyTrend) {
        if (item.messPaise > 0) map[item.date] = item.messPaise;
      }
    }
    return map;
  }, [isAdmin, publicOverviewQuery.data]);

  const loading =
    calendarQuery.isFetching ||
    (isAdmin && adminMealsQuery.isFetching) ||
    (!isAdmin && publicOverviewQuery.isFetching);

  useEffect(() => {
    const apiDays = calendarQuery.data?.days;
    if (apiDays && apiDays.length > 0 && !apiDays.some((d) => d.date === selectedDate)) {
      const todayMatch = apiDays.find((d) => d.date === calendarQuery.data?.today);
      setSelectedDate(todayMatch?.date ?? apiDays[0].date);
    }
  }, [calendarQuery.data, selectedDate]);

  useEffect(() => {
    if (calendarQuery.isError && !publicOverviewQuery.data && !cachedCalendar?.data) {
      setError((calendarQuery.error as Error)?.message || 'Unable to reach backend server.');
    } else if (calendarQuery.isSuccess || publicOverviewQuery.isSuccess) {
      setError(null);
    }
  }, [
    calendarQuery.isError,
    calendarQuery.isSuccess,
    calendarQuery.error,
    publicOverviewQuery.isSuccess,
    publicOverviewQuery.data,
    cachedCalendar?.data,
  ]);

  const fetchCalendar = useCallback(async () => {
    setError(null);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.mealCalendar(month, isAdmin) }),
      isAdmin
        ? queryClient.invalidateQueries({ queryKey: queryKeys.adminMeals(month) })
        : queryClient.invalidateQueries({ queryKey: queryKeys.publicOverview(month, false) }),
      queryClient.invalidateQueries({ queryKey: ['public-overview'] }),
      queryClient.invalidateQueries({ queryKey: queryKeys.todayMeals(today) }),
    ]);
  }, [queryClient, month, isAdmin, today]);

  useRealtimeDomainEvents(['meal:updated', 'mess:updated', 'settlement:updated'], () => {
    void fetchCalendar();
  });

  const selectedDay = days.find((d) => d.date === selectedDate) ?? null;

  const personalMealsByDate = useMemo(() => {
    const grouped: Record<string, PersonalMealRecord[]> = {};
    for (const rec of personalMeals) {
      if (!grouped[rec.date]) grouped[rec.date] = [];
      grouped[rec.date].push(rec);
    }
    return grouped;
  }, [personalMeals]);

  const selectedPersonalMeals = personalMealsByDate[selectedDate] || [];
  const existingBreakfast = selectedPersonalMeals.find((m) => m.mealType === 'breakfast');
  const existingDinner = selectedPersonalMeals.find((m) => m.mealType === 'dinner');

  // Sync input defaults cleanly when user switches calendar date
  useEffect(() => {
    if (existingBreakfast) {
      setBreakfastPrice(String(existingBreakfast.ratePaise / 100));
      setBreakfastNote(existingBreakfast.notes || 'Morning breakfast');
    } else {
      setBreakfastPrice('50');
      setBreakfastNote('Morning breakfast');
    }

    if (existingDinner) {
      setDinnerPrice(String(existingDinner.ratePaise / 100));
      setDinnerNote(existingDinner.notes || 'Dinner meal');
    } else {
      setDinnerPrice('70');
      setDinnerNote('Dinner meal');
    }
  }, [selectedDate, existingBreakfast?._id, existingBreakfast?.ratePaise, existingDinner?._id, existingDinner?.ratePaise]);

  const upsertPersonalMeal = async (
    type: 'breakfast' | 'dinner',
    priceStr: string,
    noteStr: string
  ) => {
    const numericPrice = Number(priceStr);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError(`Enter a valid non-negative price for ${type}.`);
      return;
    }

    const ratePaise = Math.round(numericPrice * 100);
    const existing = selectedPersonalMeals.find((m) => m.mealType === type);
    const attended = numericPrice > 0;

    setSavingPersonal(true);
    setError(null);
    setActionNotice(null);

    try {
      if (existing) {
        await apiClient.patch(`/admin/mess/meals/${existing._id}`, {
          ratePaise,
          attended,
          notes: noteStr.trim() || `${type === 'breakfast' ? 'Morning' : 'Dinner'} meal`,
        });
      } else {
        await apiClient.post('/admin/mess/meals', {
          billingPeriod: selectedDate.slice(0, 7),
          date: selectedDate,
          mealType: type,
          ratePaise,
          attended,
          notes: noteStr.trim() || `${type === 'breakfast' ? 'Morning' : 'Dinner'} meal`,
        });
      }
      setActionNotice(
        `Saved ${type === 'breakfast' ? 'Morning (Breakfast)' : 'Dinner'} on ${selectedDate} at ${formatPaise(ratePaise, ratePaise % 100 !== 0)}.`
      );
      await fetchCalendar();
    } catch (err: any) {
      setError(err?.message || `Failed to save ${type} expense.`);
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleSaveBothPersonalMeals = async () => {
    const bPrice = Number(breakfastPrice);
    const dPrice = Number(dinnerPrice);
    if (!Number.isFinite(bPrice) || bPrice < 0 || !Number.isFinite(dPrice) || dPrice < 0) {
      setError('Please enter valid prices for both Morning (Breakfast) and Dinner.');
      return;
    }

    setSavingPersonal(true);
    setError(null);
    setActionNotice(null);
    try {
      const bPaise = Math.round(bPrice * 100);
      const dPaise = Math.round(dPrice * 100);

      if (existingBreakfast) {
        await apiClient.patch(`/admin/mess/meals/${existingBreakfast._id}`, {
          ratePaise: bPaise,
          attended: bPrice > 0,
          notes: breakfastNote.trim() || 'Morning breakfast',
        });
      } else {
        await apiClient.post('/admin/mess/meals', {
          billingPeriod: selectedDate.slice(0, 7),
          date: selectedDate,
          mealType: 'breakfast',
          ratePaise: bPaise,
          attended: bPrice > 0,
          notes: breakfastNote.trim() || 'Morning breakfast',
        });
      }

      if (existingDinner) {
        await apiClient.patch(`/admin/mess/meals/${existingDinner._id}`, {
          ratePaise: dPaise,
          attended: dPrice > 0,
          notes: dinnerNote.trim() || 'Dinner meal',
        });
      } else {
        await apiClient.post('/admin/mess/meals', {
          billingPeriod: selectedDate.slice(0, 7),
          date: selectedDate,
          mealType: 'dinner',
          ratePaise: dPaise,
          attended: dPrice > 0,
          notes: dinnerNote.trim() || 'Dinner meal',
        });
      }

      setActionNotice(
        `Saved Morning (${formatPaise(bPaise)}) + Dinner (${formatPaise(dPaise)}) for ${selectedDate}.`
      );
      await fetchCalendar();
    } catch (err: any) {
      setError(err?.message || 'Failed to save meals for this date.');
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleDeletePersonalMeal = async (id: string) => {
    setSavingPersonal(true);
    setError(null);
    setActionNotice(null);
    try {
      await apiClient.delete(`/admin/mess/meals/${id}`);
      setActionNotice(`Removed meal record from ${selectedDate}.`);
      await fetchCalendar();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete meal record.');
    } finally {
      setSavingPersonal(false);
    }
  };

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
          const existing = personalMeals.find(
            (m) => m.date === targetDateStr && m.mealType === action.mealType
          );
          if (existing) {
            await apiClient.patch(`/admin/mess/meals/${existing._id}`, {
              ratePaise: action.ratePaise,
              attended: true,
              notes: `Voice entry: ${action.summary}`,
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

  const getDayDividedSummary = (dateStr: string): DayMealBreakdownSummary => {
    const dayObj = days.find((d) => d.date === dateStr);
    const rosterBreakfast = dayObj?.meals.breakfast?.cost.baseTotalPaise || 0;
    const rosterDinner = dayObj?.meals.dinner?.cost.baseTotalPaise || 0;
    const rosterOther =
      (dayObj?.meals.lunch?.cost.baseTotalPaise || 0) +
      (dayObj?.meals.snacks?.cost.baseTotalPaise || 0);
    const rosterBreakfastCount = Object.values(dayObj?.meals.breakfast?.statuses ?? {}).filter(
      (v) => v === 'taking'
    ).length;
    const rosterDinnerCount = Object.values(dayObj?.meals.dinner?.statuses ?? {}).filter(
      (v) => v === 'taking'
    ).length;
    const rosterOtherCount =
      Object.values(dayObj?.meals.lunch?.statuses ?? {}).filter((v) => v === 'taking').length +
      Object.values(dayObj?.meals.snacks?.statuses ?? {}).filter((v) => v === 'taking').length;

    if (isAdmin) {
      const recs = (personalMealsByDate[dateStr] || []).filter((r) => r.attended);
      let personalB = 0;
      let personalBCount = 0;
      let personalD = 0;
      let personalDCount = 0;
      let personalO = 0;
      let personalOCount = 0;

      for (const r of recs) {
        const c = r.isChargeable ? r.costPaise : 0;
        if (r.mealType === 'breakfast') {
          personalB += c;
          personalBCount += 1;
        } else if (r.mealType === 'dinner') {
          personalD += c;
          personalDCount += 1;
        } else {
          personalO += c;
          personalOCount += 1;
        }
      }

      return {
        breakfastPaise: rosterBreakfast + personalB,
        breakfastCount: rosterBreakfastCount + personalBCount,
        dinnerPaise: rosterDinner + personalD,
        dinnerCount: rosterDinnerCount + personalDCount,
        otherPaise: rosterOther + personalO,
        otherCount: rosterOtherCount + personalOCount,
        totalPaise: rosterBreakfast + rosterDinner + rosterOther + personalB + personalD + personalO,
        mealCount:
          rosterBreakfastCount +
          rosterDinnerCount +
          rosterOtherCount +
          personalBCount +
          personalDCount +
          personalOCount,
      };
    }

    const pub = publicMealBreakdown?.byDate?.[dateStr];
    const pubTotalFallback = !pub ? publicDailyMessMap[dateStr] || 0 : 0;
    return {
      breakfastPaise: rosterBreakfast + (pub?.breakfastPaise || 0),
      breakfastCount: rosterBreakfastCount + (pub?.breakfastCount || 0),
      dinnerPaise: rosterDinner + (pub?.dinnerPaise || 0),
      dinnerCount: rosterDinnerCount + (pub?.dinnerCount || 0),
      otherPaise: rosterOther + (pub?.otherPaise || 0) + pubTotalFallback,
      otherCount: rosterOtherCount + (pub?.otherCount || 0),
      totalPaise: (dayObj?.dayTotalCostPaise || 0) + (pub?.totalPaise ?? pubTotalFallback),
      mealCount:
        rosterBreakfastCount +
        rosterDinnerCount +
        rosterOtherCount +
        (pub?.mealCount || (pubTotalFallback > 0 ? 1 : 0)),
    };
  };

  const monthMealDayPaise = days.reduce((sum, d) => sum + (d.dayTotalCostPaise || 0), 0);
  const monthPersonalPaise = isAdmin
    ? personalMeals.reduce((sum, r) => sum + (r.attended && r.isChargeable ? r.costPaise : 0), 0)
    : Object.values(publicDailyMessMap).reduce((sum, v) => sum + v, 0);
  const monthTotalPaise = monthMealDayPaise + monthPersonalPaise;

  const monthBreakfastTotal = useMemo(() => {
    const rosterSum = days.reduce((sum, d) => sum + (d.meals.breakfast?.cost.baseTotalPaise || 0), 0);
    const rosterCnt = days.reduce(
      (sum, d) =>
        sum + Object.values(d.meals.breakfast?.statuses ?? {}).filter((v) => v === 'taking').length,
      0
    );
    if (isAdmin) {
      const bMeals = personalMeals.filter((m) => m.attended && m.mealType === 'breakfast');
      return {
        paise: rosterSum + bMeals.reduce((s, m) => s + (m.isChargeable ? m.costPaise : 0), 0),
        count: rosterCnt + bMeals.length,
      };
    }
    return {
      paise: rosterSum + (publicMealBreakdown?.breakfastPaise || 0),
      count: rosterCnt + (publicMealBreakdown?.breakfastCount || 0),
    };
  }, [days, isAdmin, personalMeals, publicMealBreakdown]);

  const monthDinnerTotal = useMemo(() => {
    const rosterSum = days.reduce((sum, d) => sum + (d.meals.dinner?.cost.baseTotalPaise || 0), 0);
    const rosterCnt = days.reduce(
      (sum, d) =>
        sum + Object.values(d.meals.dinner?.statuses ?? {}).filter((v) => v === 'taking').length,
      0
    );
    if (isAdmin) {
      const dMeals = personalMeals.filter((m) => m.attended && m.mealType === 'dinner');
      return {
        paise: rosterSum + dMeals.reduce((s, m) => s + (m.isChargeable ? m.costPaise : 0), 0),
        count: rosterCnt + dMeals.length,
      };
    }
    return {
      paise: rosterSum + (publicMealBreakdown?.dinnerPaise || 0),
      count: rosterCnt + (publicMealBreakdown?.dinnerCount || 0),
    };
  }, [days, isAdmin, personalMeals, publicMealBreakdown]);

  const selectedDaySummary = getDayDividedSummary(selectedDate);
  const selectedDayCombinedPaise = selectedDaySummary.totalPaise;

  const recentDates = useMemo(() => {
    const today = getTodayIST();
    const activeDates = days.filter((d) => d.date <= today);
    if (activeDates.length === 0) return days.slice(0, 6);
    return activeDates.length <= 7 ? activeDates : activeDates.slice(-6);
  }, [days]);

  return (
    <div className="space-y-6">
      <PwaStatusBanners />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            Daily meal calendar
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            {isAdmin
              ? 'Select any date to record Morning (Breakfast) and Dinner expenses with custom prices, or review daily plate history.'
              : `Read-only daily mess log for ${currentMonth}. Only Admin can add or modify entries.`}
          </p>
        </div>

        {isAdmin ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMonth((m) => addMonths(m, -1))}
              className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-100 transition-colors"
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
              className="rounded-lg border border-neutral-200 bg-white p-2 text-neutral-700 hover:bg-neutral-100 transition-colors"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700">
            <Lock className="w-3.5 h-3.5 text-neutral-500" strokeWidth={1.5} />
            <span className="tabular-nums">Current month · {currentMonth} (Read-only)</span>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {actionNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionNotice}
        </div>
      )}

      {isAdmin && (
        <VoiceCommandBar
          selectedDate={selectedDate}
          mealRates={{
            breakfast: Number(breakfastPrice) || 50,
            lunch: (selectedDay?.meals.lunch?.pricePaise ?? 7000) / 100,
            snacks: (selectedDay?.meals.snacks?.pricePaise ?? 2500) / 100,
            dinner: Number(dinnerPrice) || 70,
          }}
          onExecuteActions={handleVoiceCommand}
        />
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <div className="text-[11px] sm:text-xs font-medium text-neutral-500">Month mess total</div>
          <div className="mt-1 text-lg sm:text-2xl font-semibold text-neutral-900 tabular-nums font-mono">
            {formatPaise(monthTotalPaise, monthTotalPaise % 100 !== 0)}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
            {monthBreakfastTotal.count + monthDinnerTotal.count} entries
          </div>
        </div>

        {/* Divided Breakfast Total Card */}
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-neutral-500 truncate">Breakfast total</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
              <Coffee className="w-3.5 h-3.5" strokeWidth={1.5} />
            </span>
          </div>
          <div className="mt-1 text-lg sm:text-2xl font-semibold text-neutral-900 tabular-nums font-mono">
            {formatPaise(monthBreakfastTotal.paise, monthBreakfastTotal.paise % 100 !== 0)}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
            {monthBreakfastTotal.count} {monthBreakfastTotal.count === 1 ? 'breakfast' : 'breakfasts'}
          </div>
        </div>

        {/* Divided Dinner Total Card */}
        <div className="rounded-xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-neutral-500 truncate">Dinner total</span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 flex items-center justify-center shrink-0">
              <Moon className="w-3.5 h-3.5" strokeWidth={1.5} />
            </span>
          </div>
          <div className="mt-1 text-lg sm:text-2xl font-semibold text-neutral-900 tabular-nums font-mono">
            {formatPaise(monthDinnerTotal.paise, monthDinnerTotal.paise % 100 !== 0)}
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums">
            {monthDinnerTotal.count} {monthDinnerTotal.count === 1 ? 'dinner' : 'dinners'}
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-3.5 sm:p-4">
          <div className="flex items-center justify-between text-[11px] sm:text-xs font-medium text-neutral-500">
            <span>Selected day</span>
            <span className="hidden sm:inline">
              {!isAdmin
                ? 'Read-only'
                : isSuperAdmin
                ? 'Super Admin'
                : 'Admin'}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-1 text-base sm:text-lg font-semibold text-neutral-900 tabular-nums font-mono">
            <span className="truncate">{selectedDate.slice(5)}</span>
            <span>{formatPaise(selectedDayCombinedPaise, selectedDayCombinedPaise % 100 !== 0)}</span>
          </div>
          <div className="mt-1 text-[11px] text-neutral-500 tabular-nums truncate">
            B:{formatPaise(selectedDaySummary.breakfastPaise)} · D:{formatPaise(selectedDaySummary.dinnerPaise)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Compact Date Selection + Previous Days Spent (Read-Only) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Date Selection Card (Previous & Up to Today Only, Bespoke Selector) */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-neutral-600" strokeWidth={1.5} />
                Select Date (Till Today)
              </h2>
              <button
                type="button"
                onClick={() => {
                  if (currentMonth !== month) setMonth(currentMonth);
                  setSelectedDate(today);
                }}
                className="px-2.5 py-1 rounded-md border border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-800 hover:bg-neutral-100 transition-colors"
              >
                Today
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={selectedDate <= monthMinDate && !isAdmin}
                onClick={() => {
                  const prev = shiftIsoDate(selectedDate, -1);
                  if (!isAdmin && prev < monthMinDate) return;
                  if (isAdmin && prev.slice(0, 7) !== month) setMonth(prev.slice(0, 7));
                  setSelectedDate(prev);
                }}
                className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Previous day"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
              </button>

              <div className="flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-center text-sm font-medium text-neutral-900 font-mono tabular-nums">
                {new Date(`${selectedDate}T00:00:00Z`).toLocaleDateString('en-IN', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  timeZone: 'UTC',
                })}
                {selectedDate === today ? ' · Today' : ''}
              </div>

              <button
                type="button"
                disabled={selectedDate >= monthMaxDate}
                onClick={() => {
                  const next = shiftIsoDate(selectedDate, 1);
                  if (next > today || (!isAdmin && next > monthMaxDate)) return;
                  if (isAdmin && next.slice(0, 7) !== month) setMonth(next.slice(0, 7));
                  setSelectedDate(next);
                }}
                className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Next day"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            {/* Clean in-card day pills showing ONLY previous days up to today */}
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 pt-2 border-t border-neutral-100">
              {days
                .filter((d) => d.date <= today)
                .map((day) => {
                  const isSelected = day.date === selectedDate;
                  const isToday = day.date === today;
                  const daySum = getDayDividedSummary(day.date);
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
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-semibold tabular-nums">{day.date.slice(8, 10)}</span>
                        {isToday && (
                          <span
                            className={`rounded px-1 text-[9px] font-medium ${
                              isSelected ? 'bg-white/20 text-white' : 'bg-neutral-200 text-neutral-800'
                            }`}
                          >
                            Today
                          </span>
                        )}
                      </div>
                      <span
                        className={`mt-0.5 text-[10px] font-mono tabular-nums ${
                          isSelected ? 'text-neutral-200' : daySum.totalPaise > 0 ? 'text-emerald-700 font-medium' : 'text-neutral-500'
                        }`}
                      >
                        {formatPaise(daySum.totalPaise, daySum.totalPaise % 100 !== 0)}
                      </span>
                    </button>
                  );
                })}
            </div>

            {loading && (
              <div className="text-[11px] text-neutral-500">Syncing calendar...</div>
            )}
          </div>

          {/* Previous Days Spent (Read-Only View) */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900">Previous Days Spent</h2>
                <p className="text-[11px] text-neutral-500">Read-only history for {month}</p>
              </div>
              <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                {days.filter((d) => d.date <= getTodayIST() && getDayDividedSummary(d.date).totalPaise > 0).length} days
              </span>
            </div>

            {(() => {
              const today = getTodayIST();
              const spentDays = days
                .filter((d) => d.date <= today)
                .map((d) => ({ day: d, sum: getDayDividedSummary(d.date) }))
                .filter(({ sum }) => sum.totalPaise > 0)
                .reverse();

              if (spentDays.length === 0) {
                return (
                  <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-center text-xs text-neutral-500">
                    No previous mess spend recorded for {month} yet.
                  </div>
                );
              }

              return (
                <div className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 overflow-hidden max-h-80 overflow-y-auto">
                  {spentDays.map(({ day, sum }) => {
                    const isSelected = day.date === selectedDate;
                    const dateLabel = new Date(`${day.date}T00:00:00Z`).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      weekday: 'short',
                      timeZone: 'UTC',
                    });
                    return (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => setSelectedDate(day.date)}
                        className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors ${
                          isSelected ? 'bg-neutral-900 text-white' : 'bg-white hover:bg-neutral-50 text-neutral-900'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium tabular-nums">
                            {dateLabel}
                            {day.date === day.today ? ' · Today' : ''}
                          </div>
                          <div
                            className={`text-[11px] tabular-nums mt-0.5 ${
                              isSelected ? 'text-neutral-300' : 'text-neutral-500'
                            }`}
                          >
                            B: {formatPaise(sum.breakfastPaise, sum.breakfastPaise % 100 !== 0)} · D:{' '}
                            {formatPaise(sum.dinnerPaise, sum.dinnerPaise % 100 !== 0)}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-mono font-semibold tabular-nums shrink-0 ${
                            isSelected ? 'text-white' : 'text-emerald-700'
                          }`}
                        >
                          {formatPaise(sum.totalPaise, sum.totalPaise % 100 !== 0)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Right: Selected Day Morning & Dinner Entry + Roster Details */}
        <div className="lg:col-span-7 space-y-4">
          {/* Selected Date Banner & Quick Day Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-5 py-3.5">
            <div>
              <div className="text-sm font-semibold text-neutral-900 tabular-nums">
                {selectedDate}
              </div>
              <div className="text-xs text-neutral-500">
                {selectedDaySummary.mealCount > 0
                  ? `${selectedDaySummary.mealCount} meal ${selectedDaySummary.mealCount === 1 ? 'entry' : 'entries'} logged`
                  : 'No meals logged yet for this date'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {recentDates.map((d) => (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => setSelectedDate(d.date)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors tabular-nums ${
                    selectedDate === d.date
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  }`}
                >
                  {d.date.slice(8, 10)} {new Date(`${d.date}T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })}
                </button>
              ))}
              {selectedDay?.isMonthClosed && (
                <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-xs font-medium text-neutral-700">
                  <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Month closed
                </span>
              )}
            </div>
          </div>

          {/* Admin Morning (Breakfast) & Dinner Manual Entry Panel */}
          {isAdmin && (
            <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-neutral-100 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Morning &amp; Dinner Meal Price Entry ({selectedDate})
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Enter your exact manual amount in ₹ for Breakfast and Dinner on the selected date
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingPersonal}
                  onClick={handleSaveBothPersonalMeals}
                  className="inline-flex items-center justify-center rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-neutral-800 transition-colors disabled:opacity-50 shrink-0"
                >
                  {savingPersonal ? 'Saving...' : 'Save Morning + Dinner'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Morning / Breakfast Box */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Coffee className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                      <span className="text-xs font-semibold text-neutral-900">
                        Morning (Breakfast)
                      </span>
                    </div>
                    {existingBreakfast && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                        Saved: {formatPaise(existingBreakfast.costPaise)}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Manual Price (₹ INR)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={breakfastPrice}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                          setBreakfastPrice(raw);
                        }
                      }}
                      placeholder="e.g. 50"
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 font-mono tabular-nums focus:outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '₹50', val: '50', note: 'Single plate' },
                      { label: '₹25 (2-share)', val: '25', note: '2-person share' },
                      { label: '₹0 (Skipped)', val: '0', note: 'Skipped' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setBreakfastPrice(preset.val);
                          setBreakfastNote(preset.note);
                        }}
                        className="px-2 py-1 rounded text-[11px] font-medium bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={breakfastNote}
                    onChange={(e) => setBreakfastNote(e.target.value)}
                    placeholder="Note (optional)"
                    className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-700 focus:outline-none focus:border-neutral-900"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingPersonal}
                      onClick={() => upsertPersonalMeal('breakfast', breakfastPrice, breakfastNote)}
                      className="flex-1 rounded-lg border border-neutral-900 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {existingBreakfast ? 'Update Breakfast' : 'Save Breakfast'}
                    </button>
                    {existingBreakfast && (
                      <button
                        type="button"
                        disabled={savingPersonal}
                        onClick={() => handleDeletePersonalMeal(existingBreakfast._id)}
                        className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                        title="Delete Breakfast entry"
                        aria-label="Delete Breakfast entry"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Dinner Box */}
                <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
                      <span className="text-xs font-semibold text-neutral-900">Dinner</span>
                    </div>
                    {existingDinner && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums">
                        Saved: {formatPaise(existingDinner.costPaise)}
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-neutral-600 mb-1">
                      Manual Price (₹ INR)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={dinnerPrice}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                          setDinnerPrice(raw);
                        }
                      }}
                      placeholder="e.g. 70"
                      className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 font-mono tabular-nums focus:outline-none focus:border-neutral-900"
                    />
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: '₹70', val: '70', note: 'Single daily' },
                      { label: '₹35 (2-share)', val: '35', note: '2-person share' },
                      { label: '₹46.67 (3-share)', val: '46.67', note: '3-person share' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setDinnerPrice(preset.val);
                          setDinnerNote(preset.note);
                        }}
                        className="px-2 py-1 rounded text-[11px] font-medium bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-100 transition-colors"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={dinnerNote}
                    onChange={(e) => setDinnerNote(e.target.value)}
                    placeholder="Note (optional)"
                    className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs text-neutral-700 focus:outline-none focus:border-neutral-900"
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={savingPersonal}
                      onClick={() => upsertPersonalMeal('dinner', dinnerPrice, dinnerNote)}
                      className="flex-1 rounded-lg border border-neutral-900 bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 transition-colors disabled:opacity-50"
                    >
                      {existingDinner ? 'Update Dinner' : 'Save Dinner'}
                    </button>
                    {existingDinner && (
                      <button
                        type="button"
                        disabled={savingPersonal}
                        onClick={() => handleDeletePersonalMeal(existingDinner._id)}
                        className="p-1.5 rounded-lg border border-neutral-200 bg-white text-neutral-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                        title="Delete Dinner entry"
                        aria-label="Delete Dinner entry"
                      >
                        <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Divided Breakfast & Dinner Breakdown Cards for Selected Day */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-neutral-200 bg-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
                  <Coffee className="w-4 h-4" strokeWidth={1.5} />
                </span>
                <div>
                  <div className="text-xs font-semibold text-neutral-900">Morning (Breakfast)</div>
                  <div className="text-[11px] text-neutral-500">
                    {selectedDaySummary.breakfastCount > 0
                      ? `${selectedDaySummary.breakfastCount} recorded`
                      : 'Not logged'}
                  </div>
                </div>
              </div>
              <span className="text-base font-semibold text-neutral-900 font-mono tabular-nums">
                {formatPaise(selectedDaySummary.breakfastPaise, selectedDaySummary.breakfastPaise % 100 !== 0)}
              </span>
            </div>

            <div className="rounded-xl border border-neutral-200 bg-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 flex items-center justify-center shrink-0">
                  <Moon className="w-4 h-4" strokeWidth={1.5} />
                </span>
                <div>
                  <div className="text-xs font-semibold text-neutral-900">Dinner</div>
                  <div className="text-[11px] text-neutral-500">
                    {selectedDaySummary.dinnerCount > 0
                      ? `${selectedDaySummary.dinnerCount} recorded`
                      : 'Not logged'}
                  </div>
                </div>
              </div>
              <span className="text-base font-semibold text-neutral-900 font-mono tabular-nums">
                {formatPaise(selectedDaySummary.dinnerPaise, selectedDaySummary.dinnerPaise % 100 !== 0)}
              </span>
            </div>
          </div>

          {/* Multi-student Plate Sharing Section (only shown in detail when roster members exist) */}
          {selectedDay && selectedDay.participantOrder.length > 0 && (
            <>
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
                        {isAdmin && selectedDay.permissions.canConfigurePrice && (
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
                        {isAdmin && selectedDay.permissions.canConfigureAllocation && (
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

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {selectedDay.participantOrder.map((memberId) => {
                        const status = slot.statuses[memberId] ?? 'not_set';
                        const units = slot.cost.memberUnits[memberId] ?? 0;
                        const amountPaise = slot.cost.memberAmountsPaise[memberId] ?? 0;
                        const canToggle =
                          isAdmin && selectedDay.permissions.editableMemberIds.includes(memberId);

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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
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
