import React, { useCallback, useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import { useRealtimeDomainEvents } from '../../lib/socket';
import { formatPaise } from '../../utils/plates';

export const UnifiedFinanceCard: React.FC<{ billingPeriod: string }> = ({ billingPeriod }) => {
  const [data, setData] = useState<any>(null);

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiClient.get<{ success: boolean; data: any }>(
        `/finance/overview/${billingPeriod}`
      );
      if (res.success) setData(res.data);
    } catch {
      // Ignore if unauthenticated or offline
    }
  }, [billingPeriod]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useRealtimeDomainEvents(
    ['meal:updated', 'room-fees:updated', 'expenses:updated', 'deposit:updated', 'payment:updated', 'settlement:updated'],
    () => {
      void loadOverview();
    }
  );

  if (!data || !data.members?.length) return null;

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
          <h3 className="text-base font-medium text-neutral-900">
            Unified triple-ledger summary ({billingPeriod})
          </h3>
        </div>
        <span className="text-xs text-neutral-500">
          Combined visibility across Mess, Room Rent, Shared Expenses & Deposits
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-neutral-200 text-sm">
          <thead className="bg-neutral-50 text-left text-xs font-medium text-neutral-600">
            <tr>
              <th className="px-4 py-2.5">Student</th>
              <th className="px-4 py-2.5">Mess due</th>
              <th className="px-4 py-2.5">Room due</th>
              <th className="px-4 py-2.5">Shared owed</th>
              <th className="px-4 py-2.5">Deposit held</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {data.members.map((row: any) => (
              <tr key={row.memberId}>
                <td className="px-4 py-2.5 font-medium text-neutral-900">{row.displayName}</td>
                <td className="px-4 py-2.5 tabular-nums text-neutral-800">
                  {formatPaise(row.mess?.remainingAmountPaise ?? 0)}
                </td>
                <td className="px-4 py-2.5 tabular-nums text-neutral-800">
                  {formatPaise(row.roomFees?.remainingAmountPaise ?? 0)}
                </td>
                <td className="px-4 py-2.5 tabular-nums text-neutral-800">
                  {formatPaise(row.expenses?.owedToOthersPaise ?? 0)}
                </td>
                <td className="px-4 py-2.5 tabular-nums text-neutral-600">
                  {formatPaise(row.deposit?.heldBalancePaise ?? 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
