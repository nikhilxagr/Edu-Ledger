import React, { useMemo, useState } from 'react';
import { X, Users, AlertCircle } from 'lucide-react';
import { MealSlotView, MealType } from '../../types';
import {
  ALLOWED_PLATE_UNITS,
  MAX_UNITS,
  PLATE_UNIT_STEPS,
  formatPaise,
  formatPlateUnits,
  UNITS_PER_PLATE,
} from '../../utils/plates';
import { apiClient } from '../../services/apiClient';

interface PlateSharingModalProps {
  date: string;
  mealType: MealType;
  slot: MealSlotView;
  participantOrder: string[];
  participantNames: Record<string, string>;
  expectedRevision: number;
  onClose: () => void;
  onSaved: () => void;
}

export const PlateSharingModal: React.FC<PlateSharingModalProps> = ({
  date,
  mealType,
  slot,
  participantOrder,
  participantNames,
  expectedRevision,
  onClose,
  onSaved,
}) => {
  const initialAlloc = slot.customAllocation ??
    slot.effectiveAllocation ?? {
      mode: 'individual' as const,
      totalPlates: 1,
      memberUnits: {},
    };
  const [mode, setMode] = useState<'shared' | 'individual'>(initialAlloc.mode || 'shared');
  const [totalPlates, setTotalPlates] = useState<number>(initialAlloc.totalPlates || 1);
  const [memberUnits, setMemberUnits] = useState<Record<string, number>>(() => {
    const out: Record<string, number> = {};
    for (const id of participantOrder) {
      out[id] = initialAlloc.memberUnits?.[id] ?? 0;
    }
    return out;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unitSum = useMemo(
    () => participantOrder.reduce((acc, id) => acc + (memberUnits[id] ?? 0), 0),
    [participantOrder, memberUnits]
  );
  const expectedUnits = mode === 'shared' ? totalPlates * UNITS_PER_PLATE : unitSum;

  const isValid =
    unitSum <= MAX_UNITS &&
    (mode === 'individual' || unitSum === totalPlates * UNITS_PER_PLATE) &&
    participantOrder.every((id) => ALLOWED_PLATE_UNITS.has(memberUnits[id] ?? 0));

  const previewBasePaise =
    (mode === 'shared' ? totalPlates : Math.max(0, unitSum / UNITS_PER_PLATE)) * slot.pricePaise;

  const handleSave = async () => {
    setError(null);
    setSaving(true);
    try {
      await apiClient.put(`/meal-days/${date}/${mealType}/allocation`, {
        mode,
        totalPlates: mode === 'shared' ? totalPlates : Math.max(1, Math.ceil(unitSum / UNITS_PER_PLATE)),
        memberUnits,
        expectedRevision,
      });
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save plate sharing allocation.');
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    setSaving(true);
    try {
      await apiClient.delete(`/meal-days/${date}/${mealType}/allocation`);
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to clear custom plate allocation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-neutral-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
            <h3 className="text-base font-medium text-neutral-900">
              Plate sharing for {mealType} ({date})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" strokeWidth={1.5} />
              <span>{error}</span>
            </div>
          )}

          <div className="flex rounded-lg border border-neutral-200 bg-neutral-50 p-1">
            {(['shared', 'individual'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMode(option)}
                className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                  mode === option
                    ? 'bg-neutral-900 text-white'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {option === 'shared' ? 'Shared plates split' : 'Individual plate count'}
              </button>
            ))}
          </div>

          {mode === 'shared' && (
            <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3">
              <div>
                <div className="text-xs font-medium text-neutral-900">Total physical plates</div>
                <div className="text-[11px] text-neutral-500">
                  Member shares must sum to {totalPlates * UNITS_PER_PLATE} sixth-units ({totalPlates} plate{totalPlates > 1 ? 's' : ''})
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTotalPlates(p)}
                    className={`h-8 w-8 rounded-md text-xs font-medium tabular-nums border transition-colors ${
                      totalPlates === p
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {participantOrder.map((id) => {
              const current = memberUnits[id] ?? 0;
              return (
                <div
                  key={id}
                  className="flex items-center justify-between rounded-lg border border-neutral-200 bg-white px-3 py-2"
                >
                  <div>
                    <div className="text-sm font-medium text-neutral-900">
                      {participantNames[id] || id}
                    </div>
                    <div className="text-[11px] text-neutral-500 tabular-nums">
                      Share: {formatPlateUnits(current)} plate ({current}/6 units)
                    </div>
                  </div>
                  <select
                    value={current}
                    onChange={(e) =>
                      setMemberUnits((prev) => ({
                        ...prev,
                        [id]: Number(e.target.value),
                      }))
                    }
                    className="rounded-md border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-neutral-900 tabular-nums"
                  >
                    {PLATE_UNIT_STEPS.map((step) => (
                      <option key={step.units} value={step.units}>
                        {step.label} plate{step.units === 6 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs">
            <div>
              <span className="text-neutral-500">Allocated units: </span>
              <span
                className={`font-medium tabular-nums ${
                  isValid ? 'text-neutral-900' : 'text-rose-700'
                }`}
              >
                {unitSum} / {expectedUnits} ({formatPlateUnits(unitSum)} plates)
              </span>
            </div>
            <div className="text-right">
              <span className="text-neutral-500">Est. meal cost: </span>
              <span className="font-medium text-neutral-900 tabular-nums">
                {formatPaise(Math.round(previewBasePaise))}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-neutral-200 px-5 py-3.5 bg-neutral-50 rounded-b-xl">
          {slot.customAllocation ? (
            <button
              type="button"
              disabled={saving}
              onClick={handleClear}
              className="rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
            >
              Reset to default
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-md border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!isValid || saving}
              onClick={handleSave}
              className="rounded-md bg-neutral-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-40"
            >
              {saving ? 'Saving...' : 'Save allocation'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
