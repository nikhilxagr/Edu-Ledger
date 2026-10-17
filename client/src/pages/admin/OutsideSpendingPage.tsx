import React, { useState, useMemo } from 'react';
import {
  Receipt,
  PlusCircle,
  Search,
  Edit2,
  Trash2,
  ArrowUpDown,
  Calendar,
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

  // Add / Edit Modal State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [category, setCategory] = useState<OutsideExpenseCategory>('street_food');
  const [date, setDate] = useState(`${activePeriod}-16`);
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

  const handleOpenEdit = (exp: OutsideExpense) => {
    setEditingId(exp.id);
    setTitle(exp.title);
    setAmount(exp.amount);
    setCategory(exp.category);
    setDate(exp.date);
    setPaymentMethod(exp.paymentMethod);
    setNotes(exp.notes || '');
    setIsFormOpen(true);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || amount <= 0) return;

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
    setIsFormOpen(false);
  };

  const handleConfirmDelete = () => {
    if (deleteTargetId) {
      deleteOutsideExpense(deleteTargetId);
      setDeleteTargetId(null);
    }
  };

  // Filtered & Sorted Expenses
  const filteredExpenses = useMemo(() => {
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

  const totalFilteredAmount = useMemo(() => {
    return filteredExpenses.reduce((sum, e) => sum + e.amount, 0);
  }, [filteredExpenses]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Outside Hostel Spending Management"
        description={`Categorized student living expenses for ${activePeriod} &bull; Street food, deliveries, groceries & personal supplies`}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconLeft={<PlusCircle className="w-4 h-4" />}
            onClick={handleOpenAdd}
          >
            Record Outside Expense
          </Button>
        }
      />

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 shadow-lg space-y-4">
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
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                sortField === 'date'
                  ? 'bg-indigo-950/60 text-indigo-400 border-indigo-700/60'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Date</span>
              <ArrowUpDown className="w-3 h-3 ml-1" />
            </button>

            <button
              onClick={() => {
                if (sortField === 'amount') setSortAsc(!sortAsc);
                else {
                  setSortField('amount');
                  setSortAsc(false);
                }
              }}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold border transition ${
                sortField === 'amount'
                  ? 'bg-indigo-950/60 text-indigo-400 border-indigo-700/60'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              <span>Amount</span>
              <ArrowUpDown className="w-3 h-3 ml-1" />
            </button>
          </div>
        </div>

        {/* Filter Summary */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs text-slate-400">
          <span>
            Showing <strong>{filteredExpenses.length}</strong> of <strong>{activeOutsideExpenses.length}</strong> transactions
          </span>
          <div className="flex items-center gap-2">
            <span>Filtered Total:</span>
            <CurrencyDisplay amount={totalFilteredAmount} size="sm" className="text-slate-200" />
          </div>
        </div>
      </div>

      {/* Outside Expense Table */}
      {filteredExpenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="w-8 h-8 text-slate-500" />}
          title="No Matching Expenses Found"
          description="No outside expenditures match your active search terms and filters. Record a new expense or clear your filters."
          actionLabel="Record Expense"
          onAction={handleOpenAdd}
        />
      ) : (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/40 text-slate-400 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 font-semibold">Title / Description</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Amount (INR)</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Payment</th>
                  <th className="py-3 px-4 font-semibold">Notes</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-100 max-w-xs truncate">
                      {exp.title}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-800 text-slate-300 border border-slate-700/60">
                        {exp.category.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-400">
                      {formatINR(exp.amount)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-mono">
                      {exp.date}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 uppercase font-mono text-[10px]">
                      {exp.paymentMethod.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 max-w-xs truncate">
                      {exp.notes || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(exp)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
                          title="Edit expense"
                          aria-label="Edit expense"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTargetId(exp.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition"
                          title="Delete expense"
                          aria-label="Delete expense"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <Button variant="outline" size="sm" type="button" onClick={() => setIsFormOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              {editingId ? 'Update Record' : 'Save Expense'}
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
