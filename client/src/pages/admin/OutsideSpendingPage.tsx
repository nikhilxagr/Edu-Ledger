import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Receipt,
  PlusCircle,
  Search,
  Edit2,
  Trash2,
  ArrowUpDown,
  Calendar,
  RefreshCw,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CurrencyDisplay } from '../../components/ui/CurrencyDisplay';
import { EmptyState } from '../../components/ui/EmptyState';
import { OutsideExpense, OutsideExpenseCategory, PaymentMethod } from '../../types';
import { formatINR } from '../../utils/currency';
import { apiClient } from '../../services/apiClient';
import { DailyExpenseQuickLogger } from '../../components/features/DailyExpenseQuickLogger';
import { getTodayIST } from '../../utils/plates';
import { Link } from 'react-router-dom';
import { useRealtimeDomainEvents } from '../../lib/socket';

interface ApiOutsideExpense {
  _id: string;
  title: string;
  amountPaise: number;
  category: OutsideExpenseCategory;
  date: string;
  billingPeriod: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  receiptReference?: string;
}

export const OutsideSpendingPage: React.FC = () => {
  const {
    activePeriod,
    activeOutsideExpenses,
    addOutsideExpense,
    updateOutsideExpense,
    deleteOutsideExpense,
  } = useDemoData();

  // Search & Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>('all');
  const [sortField, setSortField] = useState<'date' | 'amount'>('date');
  const [sortAsc, setSortAsc] = useState(false);

  // Backend state
  const [dbExpenses, setDbExpenses] = useState<ApiOutsideExpense[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [category, setCategory] = useState<OutsideExpenseCategory>('street_food');
  const [date, setDate] = useState(() => {
    const t = getTodayIST();
    return t.startsWith(activePeriod) ? t : `${activePeriod}-01`;
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [notes, setNotes] = useState('');

  // Delete Dialog State
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    { value: 'street_food', label: 'Street Food & Chai' },
    { value: 'online_order', label: 'Online Orders (Zomato/Swiggy)' },
    { value: 'restaurants', label: 'Restaurants & Canteen' },
    { value: 'snacks', label: 'Snacks & Munchies' },
    { value: 'groceries', label: 'Fruits & Groceries' },
    { value: 'beverages', label: 'Coffee & Beverages' },
    { value: 'other', label: 'Stationery & Miscellaneous' },
  ];

  const paymentOptions = [
    { value: 'all', label: 'All Payment Methods' },
    { value: 'upi', label: 'UPI (GPay / PhonePe / Paytm)' },
    { value: 'cash', label: 'Cash' },
    { value: 'debit_card', label: 'Debit Card' },
    { value: 'credit_card', label: 'Credit Card' },
    { value: 'net_banking', label: 'Net Banking' },
  ];

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get<{
        success: boolean;
        data: {
          expenses: ApiOutsideExpense[];
          pagination: { total: number; totalAmountPaise: number };
        };
      }>('/admin/outside-expenses', {
        params: {
          billingPeriod: activePeriod,
          search: searchTerm.trim() || undefined,
          category: selectedCategory !== 'all' ? selectedCategory : undefined,
          paymentMethod: selectedPaymentMethod !== 'all' ? selectedPaymentMethod : undefined,
          sortBy: sortField === 'amount' ? 'amountPaise' : 'date',
          sortOrder: sortAsc ? 'asc' : 'desc',
        },
      });

      if (res.success && res.data?.expenses) {
        setDbExpenses(res.data.expenses);
      }
    } catch {
      // Graceful offline fallback: keep local demo context state
    } finally {
      setLoading(false);
    }
  }, [activePeriod, searchTerm, selectedCategory, selectedPaymentMethod, sortField, sortAsc]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  useRealtimeDomainEvents(['outside-expenses:updated'], () => {
    void fetchExpenses();
  });

  const handleOpenAdd = () => {
    setEditingId(null);
    setTitle('');
    setAmount(0);
    setCategory('street_food');
    setDate(`${activePeriod}-16`);
    setPaymentMethod('upi');
    setNotes('');
    setIsFormOpen(true);
  };

  const handleOpenEdit = (exp: OutsideExpense | ApiOutsideExpense) => {
    const id = '_id' in exp ? exp._id : exp.id;
    const amt = 'amountPaise' in exp ? exp.amountPaise / 100 : exp.amount;
    setEditingId(id);
    setTitle(exp.title);
    setAmount(amt);
    setCategory(exp.category);
    setDate(exp.date);
    setPaymentMethod(exp.paymentMethod);
    setNotes(exp.notes || '');
    setIsFormOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) return;

    setSubmitting(true);
    setFeedback(null);

    const expensePayload = {
      title: title.trim(),
      amountPaise: Math.round(amount * 100),
      category,
      date,
      billingPeriod: activePeriod,
      paymentMethod,
      notes: notes.trim() || undefined,
    };

    try {
      if (editingId) {
        await apiClient.patch(`/admin/outside-expenses/${editingId}`, expensePayload);
        setFeedback({ type: 'success', message: `Expense '${title}' updated successfully.` });
      } else {
        await apiClient.post('/admin/outside-expenses', expensePayload);
        setFeedback({ type: 'success', message: `Expense '${title}' recorded successfully.` });
      }
      await fetchExpenses();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to save expense.' });
    } finally {
      // Keep demo context in sync
      if (editingId) {
        updateOutsideExpense(editingId, {
          title,
          amount,
          category,
          date,
          paymentMethod,
          notes,
        });
      } else {
        addOutsideExpense({
          title,
          amount,
          category,
          date,
          billingPeriod: activePeriod,
          paymentMethod,
          notes,
        });
      }
      setSubmitting(false);
      setIsFormOpen(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetId) return;

    setFeedback(null);
    try {
      await apiClient.delete(`/admin/outside-expenses/${deleteTargetId}`);
      setFeedback({ type: 'success', message: 'Expense deleted successfully.' });
      await fetchExpenses();
    } catch {
      // Offline fallback
    } finally {
      deleteOutsideExpense(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  // Filtered & Sorted fallback for demo data
  const fallbackFilteredExpenses = useMemo(() => {
    return activeOutsideExpenses
      .filter((exp) => {
        const matchesSearch =
          exp.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (exp.notes && exp.notes.toLowerCase().includes(searchTerm.toLowerCase()));
        const matchesCat = selectedCategory === 'all' || exp.category === selectedCategory;
        const matchesPay =
          selectedPaymentMethod === 'all' || exp.paymentMethod === selectedPaymentMethod;
        return matchesSearch && matchesCat && matchesPay;
      })
      .sort((a, b) => {
        if (sortField === 'amount') {
          return sortAsc ? a.amount - b.amount : b.amount - a.amount;
        } else {
          const tA = new Date(a.date).getTime();
          const tB = new Date(b.date).getTime();
          return sortAsc ? tA - tB : tB - tA;
        }
      });
  }, [activeOutsideExpenses, searchTerm, selectedCategory, selectedPaymentMethod, sortField, sortAsc]);

  const hasDbExpenses = dbExpenses.length > 0;
  const displayedCount = hasDbExpenses ? dbExpenses.length : fallbackFilteredExpenses.length;
  const displayedTotalAmount = hasDbExpenses
    ? dbExpenses.reduce((sum, e) => sum + e.amountPaise / 100, 0)
    : fallbackFilteredExpenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Outside Hostel Spending Management"
        description={`Categorized student living expenses for ${activePeriod} &bull; Street food, deliveries, groceries & personal supplies`}
        actions={
          <div className="flex items-center gap-2">
            <Link
              to="/expenses"
              className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-neutral-50"
            >
              Shared splits & reimbursements
            </Link>
            <Button
              variant="outline"
              size="sm"
              iconLeft={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
              onClick={fetchExpenses}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              iconLeft={<PlusCircle className="w-4 h-4" />}
              onClick={handleOpenAdd}
            >
              Record Outside Expense
            </Button>
          </div>
        }
      />

      {feedback && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 text-xs border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Dedicated Outside Food & Daily Spending Logging Engine */}
      <DailyExpenseQuickLogger mode="outside-only" onDataChanged={fetchExpenses} />

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            placeholder="Search by title or notes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            leftAddon={<Search className="w-4 h-4" />}
          />

          <Select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            options={categoryOptions}
          />

          <Select
            value={selectedPaymentMethod}
            onChange={(e) => setSelectedPaymentMethod(e.target.value)}
            options={paymentOptions}
          />

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (sortField === 'date') setSortAsc(!sortAsc);
                else {
                  setSortField('date');
                  setSortAsc(false);
                }
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                sortField === 'date'
                  ? 'bg-neutral-900 text-white border-transparent'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Date</span>
              <ArrowUpDown className="w-3 h-3 ml-1" strokeWidth={1.5} />
            </button>

            <button
              onClick={() => {
                if (sortField === 'amount') setSortAsc(!sortAsc);
                else {
                  setSortField('amount');
                  setSortAsc(false);
                }
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-medium border transition-colors ${
                sortField === 'amount'
                  ? 'bg-neutral-900 text-white border-transparent'
                  : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-100'
              }`}
            >
              <span>Amount</span>
              <ArrowUpDown className="w-3 h-3 ml-1" />
            </button>
          </div>
        </div>

        {/* Filter Summary */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-900">{displayedCount}</strong> transaction{displayedCount === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <span>Total:</span>
            <CurrencyDisplay amount={displayedTotalAmount} size="sm" className="text-slate-900 font-bold" />
          </div>
        </div>
      </div>

      {/* Outside Expense Table */}
      {displayedCount === 0 ? (
        <EmptyState
          icon={<Receipt className="w-8 h-8 text-slate-500" />}
          title="No Matching Expenses Found"
          description="No outside expenditures match your active search terms and filters. Record a new expense or clear your filters."
          actionLabel="Record Expense"
          onAction={handleOpenAdd}
        />
      ) : (
        <div className="rounded-2xl bg-white border border-neutral-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-neutral-600 text-xs">
                  <th className="py-3 px-4 font-medium">Title / Description</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Amount (INR)</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                  <th className="py-3 px-4 font-medium">Notes</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {hasDbExpenses
                  ? dbExpenses.map((exp) => (
                      <tr key={exp._id} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-neutral-900 max-w-xs truncate">
                          {exp.title}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-neutral-100 text-neutral-700 border border-neutral-200 capitalize">
                            {exp.category.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-neutral-900 tabular-nums">
                          {formatINR(exp.amountPaise / 100)}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-500 font-mono tabular-nums">
                          {exp.date}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-700 uppercase font-mono text-[10px]">
                          {exp.paymentMethod.replace('_', ' ')}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-500 max-w-xs truncate">
                          {exp.notes || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleOpenEdit(exp)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                              title="Edit expense"
                              aria-label="Edit expense"
                            >
                              <Edit2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                            <button
                              onClick={() => setDeleteTargetId(exp._id)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              title="Delete expense"
                              aria-label="Delete expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  : fallbackFilteredExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-neutral-900 max-w-xs truncate">
                          {exp.title}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-neutral-100 text-neutral-700 border border-neutral-200 capitalize">
                            {exp.category.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-semibold text-neutral-900 tabular-nums">
                          {formatINR(exp.amount)}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-500 font-mono tabular-nums">
                          {exp.date}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-700 uppercase font-mono text-[10px]">
                          {exp.paymentMethod.replace('_', ' ')}
                        </td>
                        <td className="py-3.5 px-4 text-neutral-500 max-w-xs truncate">
                          {exp.notes || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => handleOpenEdit(exp)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
                              title="Edit expense"
                              aria-label="Edit expense"
                            >
                              <Edit2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                            <button
                              onClick={() => setDeleteTargetId(exp.id)}
                              className="p-1.5 rounded-lg text-neutral-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              title="Delete expense"
                              aria-label="Delete expense"
                            >
                              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingId ? 'Edit Outside Expense' : 'Record Outside Expense'}
        description="Add food delivery, street food, snacks, groceries, or stationery"
      >
        <form onSubmit={handleSaveExpense} className="space-y-4">
          <Input
            label="Expense Title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Evening Samosa & Chai"
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Amount in INR (₹)"
              type="number"
              value={amount || ''}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              placeholder="120"
              required
            />

            <Input
              label="Transaction Date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Expense Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as OutsideExpenseCategory)}
              options={categoryOptions.filter((c) => c.value !== 'all')}
            />

            <Select
              label="Payment Method"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              options={paymentOptions.filter((p) => p.value !== 'all')}
            />
          </div>

          <Input
            label="Notes / Context (Optional)"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Study session with roommate"
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-neutral-200">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit" disabled={submitting}>
              {submitting ? 'Saving...' : editingId ? 'Update Record' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Expense Record"
        message="Are you sure you want to delete this outside expenditure? Monthly totals and audit trails will be recalculated immediately."
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
};
