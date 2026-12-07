import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UtensilsCrossed,
  Receipt,
  PlusCircle,
  Trash2,
  Calendar,
  Coffee,
  Moon,
  Check,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { formatINR } from '../../utils/currency';
import { apiClient } from '../../services/apiClient';
import { invalidateAllLedgerQueries } from '../../lib/queryClient';
import { OutsideExpenseCategory, PaymentMethod, MealType } from '../../types';
import { getTodayIST } from '../../utils/plates';
import { ParsedVoiceAction } from '../../utils/voiceCommandParser';
import { VoiceCommandBar } from './VoiceCommandBar';

interface MealRecordItem {
  _id: string;
  billingPeriod: string;
  date: string;
  mealType: MealType;
  ratePaise: number;
  costPaise: number;
  attended: boolean;
  notes?: string;
}

interface OutsideExpenseItem {
  _id: string;
  title: string;
  amountPaise: number;
  category: OutsideExpenseCategory;
  date: string;
  paymentMethod: PaymentMethod;
  notes?: string;
}

interface Props {
  onDataChanged?: () => void;
  mode?: 'all' | 'mess-only' | 'outside-only';
}

function buildQuickDates(activePeriod: string): Array<{ label: string; date: string }> {
  const today = getTodayIST();
  const baseStr = today.startsWith(activePeriod) ? today : `${activePeriod}-05`;
  const [y, m, d] = baseStr.split('-').map(Number);
  const out: Array<{ label: string; date: string }> = [];

  // Show from day 01 when in the first week of the month so 01 Dec is always visible
  const startOffset = d <= 7 ? -(d - 1) : -5;
  for (let offset = startOffset; offset <= 0; offset += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    const iso = dt.toISOString().slice(0, 10);
    if (!iso.startsWith(activePeriod)) continue;
    const dayLabel = dt.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      timeZone: 'UTC',
    });
    out.push({
      label: iso === today ? `${dayLabel} (Today)` : dayLabel,
      date: iso,
    });
  }

  return out;
}

export const DailyExpenseQuickLogger: React.FC<Props> = ({ onDataChanged, mode = 'all' }) => {
  const { activePeriod, appSettings } = useDemoData();

  const quickDates = useMemo(() => buildQuickDates(activePeriod), [activePeriod]);
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = getTodayIST();
    return today.startsWith(activePeriod) ? today : `${activePeriod}-01`;
  });

  useEffect(() => {
    const today = getTodayIST();
    setSelectedDate(today.startsWith(activePeriod) ? today : `${activePeriod}-01`);
  }, [activePeriod]);

  const baseBreakfast = appSettings.defaultMealRates.breakfast || 50;
  const baseDinner = appSettings.defaultMealRates.dinner || 70;

  // Hostel Mess state (stored as strings so clearing inputs leaves them empty without snapping back to 0)
  const [breakfastAmount, setBreakfastAmount] = useState<string>(String(baseBreakfast));
  const [breakfastNote, setBreakfastNote] = useState<string>('1 plate');
  const [dinnerAmount, setDinnerAmount] = useState<string>(String(baseDinner));
  const [dinnerNote, setDinnerNote] = useState<string>('1 plate');
  const [messLoading, setMessLoading] = useState(false);

  // Outside Food state
  const [outsideTitle, setOutsideTitle] = useState('');
  const [outsideAmount, setOutsideAmount] = useState<string>('');
  const [outsideCategory, setOutsideCategory] = useState<OutsideExpenseCategory>('street_food');
  const [outsidePaymentMethod, setOutsidePaymentMethod] = useState<PaymentMethod>('upi');
  const [outsideLoading, setOutsideLoading] = useState(false);

  // Loaded items for selected date
  const [mealsForDate, setMealsForDate] = useState<MealRecordItem[]>([]);
  const [outsideForDate, setOutsideForDate] = useState<OutsideExpenseItem[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchDateData = useCallback(async () => {
    const periodForDate = selectedDate.slice(0, 7);
    try {
      if (mode === 'all' || mode === 'mess-only') {
        const mealRes = await apiClient.get<{ success: boolean; data: { records: MealRecordItem[] } }>(
          `/admin/mess/meals?billingPeriod=${periodForDate}&date=${selectedDate}`
        );
        if (mealRes.success && mealRes.data?.records) {
          setMealsForDate(mealRes.data.records);
        }
      }

      if (mode === 'all' || mode === 'outside-only') {
        const outRes = await apiClient.get<{ success: boolean; data: { expenses: OutsideExpenseItem[] } }>(
          `/admin/outside-expenses?billingPeriod=${periodForDate}&startDate=${selectedDate}&endDate=${selectedDate}`
        );
        if (outRes.success && outRes.data?.expenses) {
          setOutsideForDate(outRes.data.expenses);
        }
      }
    } catch {
      // Offline fallback
    }
  }, [selectedDate, mode]);

  useEffect(() => {
    void fetchDateData();
  }, [fetchDateData]);

  const breakfastRecord = mealsForDate.find((m) => m.mealType === 'breakfast');
  const dinnerRecord = mealsForDate.find((m) => m.mealType === 'dinner');

  const parseAmountInput = (raw: string): number => {
    const cleaned = raw.trim();
    if (!cleaned) return NaN;
    return Number(cleaned);
  };

  const handleLogMeal = async (type: MealType, rawAmount: string, noteText?: string, targetDateStr = selectedDate) => {
    const amountRs = parseAmountInput(rawAmount);
    if (!Number.isFinite(amountRs) || amountRs < 0) {
      setFeedback({
        type: 'error',
        message: `Please enter a valid ${type} amount.`,
      });
      return;
    }

    setMessLoading(true);
    setFeedback(null);
    try {
      await apiClient.post('/admin/mess/meals', {
        billingPeriod: targetDateStr.slice(0, 7),
        date: targetDateStr,
        mealType: type,
        ratePaise: Math.round(amountRs * 100),
        attended: amountRs > 0,
        notes: noteText || `Hostel ${type} on ${targetDateStr}`,
      });
      setFeedback({
        type: 'success',
        message: `${type[0].toUpperCase()}${type.slice(1)} recorded for ${targetDateStr} at ${formatINR(amountRs, amountRs % 1 !== 0)}.`,
      });
      await fetchDateData();
      void invalidateAllLedgerQueries();
      onDataChanged?.();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || `Failed to log ${type}.`,
      });
    } finally {
      setMessLoading(false);
    }
  };

  const handleLogBothMeals = async () => {
    const bRs = parseAmountInput(breakfastAmount);
    const dRs = parseAmountInput(dinnerAmount);
    if ((!breakfastRecord && (!Number.isFinite(bRs) || bRs < 0)) || (!dinnerRecord && (!Number.isFinite(dRs) || dRs < 0))) {
      setFeedback({
        type: 'error',
        message: 'Please enter valid amounts for Breakfast and Dinner.',
      });
      return;
    }

    setMessLoading(true);
    setFeedback(null);
    try {
      if (!breakfastRecord) {
        await apiClient.post('/admin/mess/meals', {
          billingPeriod: selectedDate.slice(0, 7),
          date: selectedDate,
          mealType: 'breakfast',
          ratePaise: Math.round(bRs * 100),
          attended: bRs > 0,
          notes: `Breakfast (${breakfastNote})`,
        });
      }
      if (!dinnerRecord) {
        await apiClient.post('/admin/mess/meals', {
          billingPeriod: selectedDate.slice(0, 7),
          date: selectedDate,
          mealType: 'dinner',
          ratePaise: Math.round(dRs * 100),
          attended: dRs > 0,
          notes: `Dinner (${dinnerNote})`,
        });
      }
      setFeedback({
        type: 'success',
        message: `Logged hostel meals for ${selectedDate} (Breakfast ${formatINR(bRs, bRs % 1 !== 0)} + Dinner ${formatINR(dRs, dRs % 1 !== 0)}).`,
      });
      await fetchDateData();
      void invalidateAllLedgerQueries();
      onDataChanged?.();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to record meals.',
      });
    } finally {
      setMessLoading(false);
    }
  };

  const handleDeleteMeal = async (id: string) => {
    try {
      await apiClient.delete(`/admin/mess/meals/${id}`);
      setFeedback({ type: 'success', message: 'Meal record removed.' });
      await fetchDateData();
      void invalidateAllLedgerQueries();
      onDataChanged?.();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to remove meal.' });
    }
  };

  const handleAddOutsideExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!outsideTitle.trim() || !outsideAmount || Number(outsideAmount) <= 0) {
      setFeedback({ type: 'error', message: 'Please provide item name and a valid amount.' });
      return;
    }

    setOutsideLoading(true);
    setFeedback(null);
    try {
      await apiClient.post('/admin/outside-expenses', {
        title: outsideTitle.trim(),
        amountPaise: Math.round(Number(outsideAmount) * 100),
        category: outsideCategory,
        date: selectedDate,
        billingPeriod: selectedDate.slice(0, 7),
        paymentMethod: outsidePaymentMethod,
      });
      setFeedback({
        type: 'success',
        message: `Recorded "${outsideTitle}" (${formatINR(Number(outsideAmount))}) on ${selectedDate}.`,
      });
      setOutsideTitle('');
      setOutsideAmount('');
      await fetchDateData();
      void invalidateAllLedgerQueries();
      onDataChanged?.();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Failed to add outside food expense.',
      });
    } finally {
      setOutsideLoading(false);
    }
  };

  const handleDeleteOutside = async (id: string) => {
    try {
      await apiClient.delete(`/admin/outside-expenses/${id}`);
      setFeedback({ type: 'success', message: 'Outside expense removed.' });
      await fetchDateData();
      void invalidateAllLedgerQueries();
      onDataChanged?.();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err?.message || 'Failed to delete expense.' });
    }
  };

  const handleExecuteVoiceActions = async (actions: ParsedVoiceAction[], targetDateStr: string) => {
    setFeedback(null);
    if (targetDateStr !== selectedDate) {
      setSelectedDate(targetDateStr);
    }

    const summaries: string[] = [];
    for (const action of actions) {
      if (action.kind === 'meal') {
        if (action.mealType === 'breakfast') {
          setBreakfastAmount(String(Number((action.ratePaise / 100).toFixed(2))));
        } else if (action.mealType === 'dinner') {
          setDinnerAmount(String(Number((action.ratePaise / 100).toFixed(2))));
        }

        await apiClient.post('/admin/mess/meals', {
          billingPeriod: targetDateStr.slice(0, 7),
          date: targetDateStr,
          mealType: action.mealType,
          ratePaise: action.ratePaise,
          attended: true,
          notes: `Voice entry: ${action.summary}`,
        });
        summaries.push(action.summary);
      } else {
        await apiClient.post('/admin/outside-expenses', {
          title: action.title,
          amountPaise: action.amountPaise,
          category: action.category,
          date: targetDateStr,
          billingPeriod: targetDateStr.slice(0, 7),
          paymentMethod: action.paymentMethod,
          notes: `Voice entry`,
        });
        summaries.push(action.summary);
      }
    }

    setFeedback({
      type: 'success',
      message: `Voice command applied for ${targetDateStr}: ${summaries.join(' · ')}`,
    });
    await fetchDateData();
    void invalidateAllLedgerQueries();
    onDataChanged?.();
  };

  const totalMessDay = mealsForDate.reduce((sum, m) => sum + m.costPaise / 100, 0);
  const totalOutsideDay = outsideForDate.reduce((sum, o) => sum + o.amountPaise / 100, 0);
  const totalDay = totalMessDay + totalOutsideDay;

  const dinnerThreeShareRupees = Number(((2 * baseDinner) / 3).toFixed(2)); // ₹46.67 when 2 plates shared by 3
  const breakfastNumeric = breakfastAmount.trim() === '' ? 0 : Number(breakfastAmount) || 0;
  const dinnerNumeric = dinnerAmount.trim() === '' ? 0 : Number(dinnerAmount) || 0;

  return (
    <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
      {/* Header & Date Navigation */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-neutral-200">
        <div className="flex items-center gap-3">
          <span className="p-2 rounded-xl bg-neutral-100 text-neutral-900 border border-neutral-200 shrink-0">
            {mode === 'mess-only' ? (
              <UtensilsCrossed className="w-4 h-4 text-neutral-900" strokeWidth={1.5} />
            ) : mode === 'outside-only' ? (
              <Receipt className="w-4 h-4 text-neutral-900" strokeWidth={1.5} />
            ) : (
              <Calendar className="w-4 h-4 text-neutral-900" strokeWidth={1.5} />
            )}
          </span>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-semibold text-neutral-900 tracking-tight truncate">
              {mode === 'mess-only'
                ? 'Daily Hostel Meal Entry'
                : mode === 'outside-only'
                ? 'Outside Expense Quick Entry'
                : 'Daily Expense Quick Entry'}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5 truncate">
              {mode === 'mess-only'
                ? 'Log Breakfast & Dinner with quick share presets'
                : mode === 'outside-only'
                ? 'Record outside snacks and canteen spending'
                : 'Record hostel meals and outdoor spending'}
            </p>
          </div>
        </div>

        {/* Dynamic Live Date Selector (Single Scroll Row on Mobile + Native Date Picker) */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {quickDates.map((q) => (
              <button
                key={q.date}
                type="button"
                onClick={() => setSelectedDate(q.date)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors border tabular-nums shrink-0 ${
                  selectedDate === q.date
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-white border-neutral-200 text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={selectedDate}
            max={getTodayIST()}
            onChange={(e) => {
              const val = e.target.value;
              if (val && val <= getTodayIST()) setSelectedDate(val);
            }}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-neutral-200 bg-white text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900 tabular-nums shrink-0"
          />
        </div>
      </div>

      {/* Embedded Voice & Quick Command Logger */}
      <VoiceCommandBar
        selectedDate={selectedDate}
        mealRates={{
          breakfast: baseBreakfast,
          lunch: appSettings.defaultMealRates.lunch || 70,
          snacks: appSettings.defaultMealRates.snacks || 25,
          dinner: baseDinner,
        }}
        onExecuteActions={handleExecuteVoiceActions}
      />

      {feedback && (
        <div
          className={`p-3.5 rounded-xl flex items-center justify-between text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Entry Grid */}
      <div className={`grid gap-4 sm:gap-5 ${mode === 'all' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'}`}>
        {(mode === 'all' || mode === 'mess-only') && (
          <div className={mode === 'mess-only' ? 'space-y-3' : 'p-4 sm:p-5 rounded-xl border border-neutral-200 bg-neutral-50 space-y-3'}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <UtensilsCrossed className="w-4 h-4 text-neutral-800 shrink-0" strokeWidth={1.5} />
                <h3 className="text-sm font-medium text-neutral-900 truncate">
                  Meals ({selectedDate})
                </h3>
              </div>
              <span className="text-xs text-neutral-500 shrink-0">
                Subtotal:{' '}
                <strong className="text-neutral-900 font-mono font-semibold text-sm tabular-nums">
                  {formatINR(totalMessDay, totalMessDay % 1 !== 0)}
                </strong>
              </span>
            </div>

            <div className={`grid gap-3 ${mode === 'mess-only' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
            {/* Breakfast Row with 3 Share/Skip Presets */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-neutral-200 bg-white space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 flex items-center justify-center">
                    <Coffee className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Breakfast</div>
                    <div className="text-[11px] text-neutral-500">
                      Base ₹{baseBreakfast} · Shared by 2 = ₹{baseBreakfast / 2}
                    </div>
                  </div>
                </div>

                {breakfastRecord ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-medium border border-emerald-200 tabular-nums">
                      <Check className="w-3.5 h-3.5" strokeWidth={1.5} /> ₹{breakfastRecord.costPaise / 100} Logged
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeal(breakfastRecord._id)}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-neutral-100"
                      title="Remove breakfast"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="w-24">
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={breakfastAmount}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                            setBreakfastAmount(raw);
                          }
                        }}
                        className="py-1 text-xs tabular-nums"
                      />
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={messLoading}
                      onClick={() => handleLogMeal('breakfast', breakfastAmount, `Breakfast (${breakfastNote})`)}
                    >
                      Add
                    </Button>
                  </div>
                )}
              </div>

              {!breakfastRecord && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {[
                    { label: `Single (₹${baseBreakfast})`, val: baseBreakfast, note: '1 plate' },
                    { label: `2-share (₹${baseBreakfast / 2})`, val: baseBreakfast / 2, note: '1/2 shared' },
                    { label: 'Skipped (₹0)', val: 0, note: 'Skipped' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setBreakfastAmount(String(preset.val));
                        setBreakfastNote(preset.note);
                      }}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium tabular-nums ${
                        breakfastAmount.trim() !== '' && breakfastNumeric === preset.val
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Dinner Row with 3 Share Presets */}
            <div className="p-3.5 sm:p-4 rounded-xl border border-neutral-200 bg-white space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-200 flex items-center justify-center">
                    <Moon className="w-4 h-4" strokeWidth={1.5} />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-neutral-900">Dinner</div>
                    <div className="text-[11px] text-neutral-500">
                      Base ₹{baseDinner} · 2-share ₹{baseDinner / 2} · 3-share ₹{dinnerThreeShareRupees}
                    </div>
                  </div>
                </div>

                {dinnerRecord ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-medium border border-emerald-200 tabular-nums">
                      <Check className="w-3.5 h-3.5" strokeWidth={1.5} /> ₹{dinnerRecord.costPaise / 100} Logged
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeal(dinnerRecord._id)}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-rose-600 hover:bg-neutral-100"
                      title="Remove dinner"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <div className="w-24">
                      <Input
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={dinnerAmount}
                        onChange={(e) => {
                          const raw = e.target.value;
                          if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                            setDinnerAmount(raw);
                          }
                        }}
                        className="py-1 text-xs tabular-nums"
                      />
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={messLoading}
                      onClick={() => handleLogMeal('dinner', dinnerAmount, `Dinner (${dinnerNote})`)}
                    >
                      Add
                    </Button>
                  </div>
                )}
              </div>

              {!dinnerRecord && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {[
                    { label: `Single (₹${baseDinner})`, val: baseDinner, note: '1 plate' },
                    { label: `2-share (₹${baseDinner / 2})`, val: baseDinner / 2, note: '2-person share' },
                    { label: `3-share (₹${dinnerThreeShareRupees})`, val: dinnerThreeShareRupees, note: '2 plates / 3 persons' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setDinnerAmount(String(preset.val));
                        setDinnerNote(preset.note);
                      }}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium tabular-nums ${
                        dinnerAmount.trim() !== '' && dinnerNumeric === preset.val
                          ? 'border-neutral-900 bg-neutral-900 text-white'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-neutral-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            </div>

            {(!breakfastRecord || !dinnerRecord) && (
              <Button
                variant="secondary"
                size="sm"
                fullWidth
                isLoading={messLoading}
                onClick={handleLogBothMeals}
              >
                Log both meals (Breakfast ₹{breakfastNumeric} + Dinner ₹{dinnerNumeric} = ₹
                {(breakfastNumeric + dinnerNumeric).toFixed((breakfastNumeric + dinnerNumeric) % 1 === 0 ? 0 : 2)})
              </Button>
            )}
          </div>
        )}

        {(mode === 'all' || mode === 'outside-only') && (
          <form
            onSubmit={handleAddOutsideExpense}
            className="p-5 rounded-xl border border-neutral-200 bg-neutral-50 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-neutral-800" strokeWidth={1.5} />
                <h3 className="text-sm font-medium text-neutral-900">
                  Outside food & canteen ({selectedDate})
                </h3>
              </div>
              <span className="text-xs text-neutral-500">
                Subtotal:{' '}
                <strong className="text-neutral-900 font-mono font-semibold text-sm tabular-nums">
                  {formatINR(totalOutsideDay)}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Food item or title"
                type="text"
                placeholder="e.g. Chai, Samosa, Canteen"
                value={outsideTitle}
                onChange={(e) => setOutsideTitle(e.target.value)}
                required
              />
              <Input
                label="Amount (INR)"
                type="text"
                inputMode="decimal"
                placeholder="Amount"
                value={outsideAmount}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (raw === '' || /^\d*(\.\d{0,2})?$/.test(raw)) {
                    setOutsideAmount(raw);
                  }
                }}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Category"
                value={outsideCategory}
                onChange={(e) => setOutsideCategory(e.target.value as OutsideExpenseCategory)}
                options={[
                  { value: 'street_food', label: 'Street Food & Chai' },
                  { value: 'restaurants', label: 'Canteen & Restaurant' },
                  { value: 'snacks', label: 'Evening Snacks' },
                  { value: 'online_order', label: 'Online (Zomato/Swiggy)' },
                  { value: 'groceries', label: 'Fruits & Groceries' },
                ]}
              />
              <Select
                label="Payment method"
                value={outsidePaymentMethod}
                onChange={(e) => setOutsidePaymentMethod(e.target.value as PaymentMethod)}
                options={[
                  { value: 'upi', label: 'UPI (GPay/PhonePe)' },
                  { value: 'cash', label: 'Cash' },
                  { value: 'debit_card', label: 'Card' },
                ]}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              fullWidth
              isLoading={outsideLoading}
              iconLeft={<PlusCircle className="w-4 h-4" strokeWidth={1.5} />}
            >
              Add outside food expense
            </Button>
          </form>
        )}
      </div>

      {/* Daily Total Summary & Logged Items List */}
      <div className="pt-4 border-t border-neutral-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-medium text-neutral-500">
            {mode === 'mess-only'
              ? `Hostel dining total for ${selectedDate}:`
              : mode === 'outside-only'
              ? `Outside spending total for ${selectedDate}:`
              : `Total recognized for ${selectedDate}:`}
          </span>
          <span className="text-lg font-semibold text-neutral-900 font-mono tabular-nums">
            {mode === 'mess-only'
              ? formatINR(totalMessDay, totalMessDay % 1 !== 0)
              : mode === 'outside-only'
              ? formatINR(totalOutsideDay)
              : formatINR(totalDay, totalDay % 1 !== 0)}
          </span>
          {mode === 'all' && (
            <span className="text-xs text-neutral-500 tabular-nums">
              (Hostel Mess: ₹{totalMessDay} + Outside: ₹{totalOutsideDay})
            </span>
          )}
        </div>

        {(mode === 'all' || mode === 'outside-only') && outsideForDate.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {outsideForDate.map((item) => (
              <span
                key={item._id}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-neutral-50 text-neutral-900 text-xs border border-neutral-200"
              >
                <span className="font-medium">{item.title}:</span>
                <span className="font-mono font-semibold tabular-nums">₹{item.amountPaise / 100}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteOutside(item._id)}
                  className="text-neutral-400 hover:text-rose-600 ml-1"
                  title="Remove item"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
