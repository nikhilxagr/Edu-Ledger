import React, { useState, useEffect, useCallback } from 'react';
import {
  Edit2,
  AlertTriangle,
  RefreshCw,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { MonthSelector } from '../../components/ui/MonthSelector';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';
import { CategoryBudgets } from '../../types';
import { formatINR } from '../../utils/currency';
import { apiClient } from '../../services/apiClient';
import { useRealtimeDomainEvents } from '../../lib/socket';

interface ApiBudgetData {
  _id: string;
  billingPeriod: string;
  totalBudgetPaise: number;
  categoryBudgetsPaise?: {
    hostelAccommodationPaise?: number;
    hostelMessPaise?: number;
    restaurantsPaise?: number;
    streetFoodPaise?: number;
    onlineOrderPaise?: number;
    snacksPaise?: number;
    groceriesPaise?: number;
    beveragesPaise?: number;
    otherPaise?: number;
  };
  notes?: string;
}

export const BudgetManagementPage: React.FC = () => {
  const { activePeriod, currentSummary, budgets, updateBudget } = useDemoData();

  const [dbBudget, setDbBudget] = useState<ApiBudgetData | null>(null);
  const [actualExpenses, setActualExpenses] = useState<{
    hostelPaise: number;
    messPaise: number;
    outsidePaise: number;
    totalPaise: number;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const currentBudget = budgets[activePeriod] || {
    id: `bgt_${activePeriod}`,
    billingPeriod: activePeriod,
    totalBudget: 8000,
    categoryBudgets: {
      hostelAccommodation: 2600,
      hostelMess: 2800,
      restaurants: 700,
      street_food: 400,
      online_order: 600,
      groceries: 500,
      beverages: 200,
      other: 200,
    },
    notes: 'Default student budget target',
    createdAt: new Date().toISOString(),
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [totalBudgetInput, setTotalBudgetInput] = useState<number>(currentBudget.totalBudget);
  const [catBudgets, setCatBudgets] = useState<CategoryBudgets>(currentBudget.categoryBudgets);
  const [notesInput, setNotesInput] = useState(currentBudget.notes || '');

  const fetchBudgetData = useCallback(async () => {
    try {
      setLoading(true);
      // Fetch budget from backend
      const budgetRes = await apiClient.get<{ success: boolean; data: { budget: ApiBudgetData | null } }>(
        `/admin/budgets/${activePeriod}`
      );
      if (budgetRes.success && budgetRes.data?.budget) {
        const b = budgetRes.data.budget;
        setDbBudget(b);
        setTotalBudgetInput(b.totalBudgetPaise / 100);
        setNotesInput(b.notes || '');
        if (b.categoryBudgetsPaise) {
          const cb = b.categoryBudgetsPaise;
          setCatBudgets({
            hostelAccommodation: (cb.hostelAccommodationPaise || 260000) / 100,
            hostelMess: (cb.hostelMessPaise || 280000) / 100,
            restaurants: (cb.restaurantsPaise || 70000) / 100,
            street_food: (cb.streetFoodPaise || 40000) / 100,
            online_order: (cb.onlineOrderPaise || 60000) / 100,
            groceries: (cb.groceriesPaise || 50000) / 100,
            beverages: (cb.beveragesPaise || 20000) / 100,
            other: (cb.otherPaise || 20000) / 100,
          });
        }
      } else {
        setDbBudget(null);
      }

      // Fetch live analytics for authoritative actual expenditure
      const analyticsRes = await apiClient.get<{ success: boolean; data: any }>(
        '/admin/analytics/dashboard',
        { params: { period: activePeriod } }
      );
      if (analyticsRes.success && analyticsRes.data?.kpis) {
        setActualExpenses({
          hostelPaise: analyticsRes.data.kpis.hostelAccommodationChargesPaise,
          messPaise: analyticsRes.data.kpis.messExpenditurePaise,
          outsidePaise: analyticsRes.data.kpis.outsideSpendingPaise,
          totalPaise: analyticsRes.data.kpis.totalRecognizedExpenditurePaise,
        });
      }
    } catch {
      // Offline fallback: keep local demo context state
    } finally {
      setLoading(false);
    }
  }, [activePeriod]);

  useEffect(() => {
    fetchBudgetData();
  }, [fetchBudgetData]);

  useRealtimeDomainEvents(
    ['budgets:updated', 'meal:updated', 'mess:updated', 'outside-expenses:updated', 'hostel-fees:updated'],
    () => {
      void fetchBudgetData();
    }
  );

  const activeTotalBudget = dbBudget ? dbBudget.totalBudgetPaise / 100 : currentBudget.totalBudget;
  const activeTotalExpense = actualExpenses ? actualExpenses.totalPaise / 100 : currentSummary.totalExpense;
  const activeRemainingBudget = activeTotalBudget - activeTotalExpense;
  const isOverBudget = activeRemainingBudget < 0;
  const utilization = activeTotalBudget > 0 ? Math.round((activeTotalExpense / activeTotalBudget) * 1000) / 10 : 0;

  const handleOpenEdit = () => {
    setTotalBudgetInput(activeTotalBudget);
    setNotesInput(dbBudget?.notes || currentBudget.notes || '');
    setModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    const payload = {
      billingPeriod: activePeriod,
      totalBudgetPaise: Math.round(totalBudgetInput * 100),
      categoryBudgetsPaise: {
        hostelAccommodationPaise: Math.round((catBudgets.hostelAccommodation || 2600) * 100),
        hostelMessPaise: Math.round((catBudgets.hostelMess || 2800) * 100),
        restaurantsPaise: Math.round((catBudgets.restaurants || 700) * 100),
        streetFoodPaise: Math.round((catBudgets.street_food || 400) * 100),
        onlineOrderPaise: Math.round((catBudgets.online_order || 600) * 100),
        groceriesPaise: Math.round((catBudgets.groceries || 500) * 100),
        beveragesPaise: Math.round((catBudgets.beverages || 200) * 100),
        otherPaise: Math.round((catBudgets.other || 200) * 100),
      },
      notes: notesInput.trim() || undefined,
    };

    try {
      if (dbBudget) {
        await apiClient.put(`/admin/budgets/${activePeriod}`, payload);
        setFeedback({ type: 'success', message: `Budget for ${activePeriod} updated successfully.` });
      } else {
        await apiClient.post('/admin/budgets', payload);
        setFeedback({ type: 'success', message: `Budget for ${activePeriod} created successfully.` });
      }
      await fetchBudgetData();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save budget on server.' });
    } finally {
      updateBudget(activePeriod, totalBudgetInput, catBudgets, notesInput);
      setSubmitting(false);
      setModalOpen(false);
    }
  };

  const hostelActual = actualExpenses ? actualExpenses.hostelPaise / 100 : currentSummary.hostelAccommodationFee;
  const messActual = actualExpenses ? actualExpenses.messPaise / 100 : currentSummary.totalMessExpense;
  const outsideActual = actualExpenses ? actualExpenses.outsidePaise / 100 : currentSummary.totalOutsideExpense;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Monthly Budget & Threshold Management"
        description={`Set living expenditure ceilings and category allocations for ${activePeriod}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <MonthSelector />
            <Button
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchBudgetData}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={<Edit2 className="w-4 h-4" />}
              onClick={handleOpenEdit}
            >
              Adjust Budget Limits
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs border ${
            feedback.type === 'success'
              ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
              : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Over-budget Warning State if Exceeded */}
      {isOverBudget && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-300">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-rose-200 block text-sm">Monthly Budget Ceilings Exceeded!</strong>
            <p className="text-rose-300/90 text-xs mt-0.5">
              Net expenditure ({formatINR(activeTotalExpense)}) has exceeded your established budget limit of {formatINR(activeTotalBudget)} by {formatINR(Math.abs(activeRemainingBudget))}. Review outside spending categories.
            </p>
          </div>
        </div>
      )}

      {/* Main Budget Health Gauge Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block mb-1">
              Monthly Utilization Overview
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Budget Health &bull; {activePeriod}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Target monthly ceiling: {formatINR(activeTotalBudget)}
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-500 block">Remaining Balance</span>
            <CurrencyDisplay
              amount={activeRemainingBudget}
              size="2xl"
              colored
            />
            <span className="text-xs text-slate-500 block mt-0.5 font-medium">
              {utilization}% of budget utilized
            </span>
          </div>
        </div>

        {/* Progress Bar Gauge */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Spent: <strong className="text-slate-900">{formatINR(activeTotalExpense)}</strong></span>
            <span>Total Limit: {formatINR(activeTotalBudget)}</span>
          </div>
          <div className="w-full h-3 rounded-full bg-neutral-100 border border-neutral-200 overflow-hidden">
            <div
              className={`h-full rounded-full transition-colors ${
                isOverBudget
                  ? 'bg-rose-600'
                  : utilization > 80
                  ? 'bg-amber-600'
                  : 'bg-neutral-900'
              }`}
              style={{ width: `${Math.min(utilization, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Category Allocations Breakdown Table */}
      <div className="p-6 rounded-2xl bg-white border border-neutral-200 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-neutral-900">
            Category Budget Breakdown &amp; Variance
          </h3>
          <p className="text-xs text-neutral-500">
            Comparison of allocated category ceilings versus actual expenditures
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500 text-[11px]">
                <th className="py-3 px-4 font-medium">Cost center</th>
                <th className="py-3 px-4 font-medium">Allocated limit (INR)</th>
                <th className="py-3 px-4 font-medium">Actual spend (INR)</th>
                <th className="py-3 px-4 font-medium">Variance</th>
                <th className="py-3 px-4 font-medium text-right">Health status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {/* Row 1: Hostel Accommodation (₹2,600) */}
              <tr className="hover:bg-neutral-50 transition-colors">
                <td className="py-3 px-4 font-semibold text-neutral-900">Hostel Accommodation</td>
                <td className="py-3 px-4 font-mono tabular-nums font-medium text-neutral-700">
                  {formatINR(catBudgets.hostelAccommodation || 2600)}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums font-semibold text-neutral-900">
                  {formatINR(hostelActual)}
                </td>
                <td className="py-3 px-4 text-emerald-700 font-mono tabular-nums">
                  {formatINR((catBudgets.hostelAccommodation || 2600) - hostelActual)}
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    On target
                  </span>
                </td>
              </tr>

              {/* Row 2: Hostel Mess Dining */}
              <tr className="hover:bg-neutral-50 transition-colors">
                <td className="py-3 px-4 font-semibold text-neutral-900">Hostel Mess Dining</td>
                <td className="py-3 px-4 font-mono tabular-nums font-medium text-neutral-700">
                  {formatINR(catBudgets.hostelMess || 2800)}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums font-semibold text-emerald-700">
                  {formatINR(messActual)}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums text-neutral-600">
                  {formatINR((catBudgets.hostelMess || 2800) - messActual)}
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Controlled
                  </span>
                </td>
              </tr>

              {/* Row 3: Outside Living */}
              <tr className="hover:bg-neutral-50 transition-colors">
                <td className="py-3 px-4 font-semibold text-neutral-900">Outside Living &amp; Food</td>
                <td className="py-3 px-4 font-mono tabular-nums font-medium text-neutral-700">
                  {formatINR(
                    Math.max(
                      0,
                      activeTotalBudget -
                        (catBudgets.hostelAccommodation || 2600) -
                        (catBudgets.hostelMess || 2800)
                    )
                  )}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums font-semibold text-amber-700">
                  {formatINR(outsideActual)}
                </td>
                <td className="py-3 px-4 font-mono tabular-nums text-neutral-600">
                  {formatINR(
                    activeTotalBudget -
                      (catBudgets.hostelAccommodation || 2600) -
                      (catBudgets.hostelMess || 2800) -
                      outsideActual
                  )}
                </td>
                <td className="py-3 px-4 text-right">
                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
                    Active
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Budget Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Adjust Monthly Budget Limits &bull; ${activePeriod}`}
        description="Set total monthly ceiling and fine-tune allocations across cost centers"
      >
        <form onSubmit={handleSaveBudget} className="space-y-4">
          <Input
            label="Total Monthly Budget (INR)"
            type="number"
            value={totalBudgetInput}
            onChange={(e) => setTotalBudgetInput(parseFloat(e.target.value) || 0)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Hostel Room Allocation (INR)"
              type="number"
              value={catBudgets.hostelAccommodation || 2600}
              onChange={(e) =>
                setCatBudgets((prev) => ({
                  ...prev,
                  hostelAccommodation: parseFloat(e.target.value) || 0,
                }))
              }
              helperText="Baseline room fee is ₹2,600"
            />

            <Input
              label="Hostel Mess Budget (INR)"
              type="number"
              value={catBudgets.hostelMess || 2800}
              onChange={(e) =>
                setCatBudgets((prev) => ({
                  ...prev,
                  hostelMess: parseFloat(e.target.value) || 0,
                }))
              }
            />
          </div>

          <Input
            label="Budget Strategy Notes"
            type="text"
            value={notesInput}
            onChange={(e) => setNotesInput(e.target.value)}
            placeholder="e.g. Midterm exam month ceiling"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Budget Limits'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
