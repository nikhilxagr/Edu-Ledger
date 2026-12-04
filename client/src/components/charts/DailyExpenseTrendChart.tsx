import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { formatINR } from '../../utils/currency';

interface DailyTrendItem {
  date: string;
  hostel: number;
  mess: number;
  outside: number;
  total: number;
}

interface DailyExpenseTrendChartProps {
  data: DailyTrendItem[];
  height?: number;
}

export const DailyExpenseTrendChart: React.FC<DailyExpenseTrendChartProps> = ({
  data,
  height = 280,
}) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-xs text-neutral-500">
        No daily spending records available for this period
      </div>
    );
  }

  // Format date label to day number (e.g. "Day 04")
  const formattedData = data.map((item) => ({
    ...item,
    dayLabel: item.date.split('-')[2] ? `Day ${parseInt(item.date.split('-')[2])}` : item.date,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const dayData = payload[0].payload as DailyTrendItem;
      return (
        <div className="bg-white border border-neutral-200 rounded-xl p-3 shadow-sm text-xs text-neutral-900">
          <div className="font-semibold text-neutral-900 mb-1.5 border-b border-neutral-100 pb-1">
            {dayData.date}
          </div>
          <div className="space-y-1">
            {dayData.hostel > 0 && (
              <div className="flex items-center justify-between gap-4 text-neutral-600">
                <span>Hostel fee</span>
                <span className="font-mono tabular-nums font-medium text-neutral-900">{formatINR(dayData.hostel)}</span>
              </div>
            )}
            {dayData.mess > 0 && (
              <div className="flex items-center justify-between gap-4 text-emerald-700">
                <span>Mess dining</span>
                <span className="font-mono tabular-nums font-medium">{formatINR(dayData.mess)}</span>
              </div>
            )}
            {dayData.outside > 0 && (
              <div className="flex items-center justify-between gap-4 text-amber-700">
                <span>Outside living</span>
                <span className="font-mono tabular-nums font-medium">{formatINR(dayData.outside)}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 font-semibold text-neutral-900 border-t border-neutral-100 pt-1 mt-1">
              <span>Day total</span>
              <span className="font-mono tabular-nums">{formatINR(dayData.total)}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formattedData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="totalSpendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
            </linearGradient>
            <linearGradient id="outsideSpendGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="dayLabel"
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#e2e8f0' }}
          />
          <YAxis
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#e2e8f0' }}
            tickFormatter={(val) => `₹${val}`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="total"
            name="Total Expenditure"
            stroke="#6366f1"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#totalSpendGradient)"
          />
          <Area
            type="monotone"
            dataKey="outside"
            name="Outside Expenses"
            stroke="#f59e0b"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#outsideSpendGradient)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
