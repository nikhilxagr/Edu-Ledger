import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { formatINR } from '../../utils/currency';

interface MoMItem {
  metric: string;
  current: number;
  previous: number;
  diff: number;
  diffPct: number;
}

interface MonthOverMonthComparisonChartProps {
  data: MoMItem[];
  currentPeriodName?: string;
  previousPeriodName?: string;
  height?: number;
}

export const MonthOverMonthComparisonChart: React.FC<MonthOverMonthComparisonChartProps> = ({
  data,
  currentPeriodName = 'Current Month',
  previousPeriodName = 'Previous Month',
  height = 260,
}) => {
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const item = data.find((d) => d.metric === label);
      return (
        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-sm text-xs text-neutral-900">
          <div className="font-semibold text-neutral-900 mb-1.5 border-b border-neutral-100 pb-1">
            {label}
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-4 text-neutral-600">
              <span>{previousPeriodName}</span>
              <span className="font-mono tabular-nums">{formatINR(payload[0]?.value || 0)}</span>
            </div>
            <div className="flex items-center justify-between gap-4 text-neutral-900 font-semibold">
              <span>{currentPeriodName}</span>
              <span className="font-mono tabular-nums">{formatINR(payload[1]?.value || 0)}</span>
            </div>
            {item && (
              <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-neutral-100 text-[11px]">
                <span className="text-neutral-500">Variance</span>
                <span className={item.diff > 0 ? 'text-rose-700 font-mono tabular-nums' : 'text-emerald-700 font-mono tabular-nums'}>
                  {item.diff > 0 ? `+${formatINR(item.diff)}` : formatINR(item.diff)} ({item.diffPct}%)
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="metric" stroke="#64748b" fontSize={11} tickLine={false} />
          <YAxis
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
            tickFormatter={(val) => `₹${val}`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ paddingBottom: '10px', fontSize: '12px' }}
          />
          <Bar dataKey="previous" name={previousPeriodName} fill="#94a3b8" radius={[4, 4, 0, 0]} />
          <Bar dataKey="current" name={currentPeriodName} fill="#0f172a" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
