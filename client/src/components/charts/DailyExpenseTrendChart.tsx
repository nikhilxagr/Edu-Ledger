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
      <div className="h-64 flex items-center justify-center text-xs text-slate-500">
        No daily spending records available for this period.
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
        <div className="bg-slate-900/95 border border-slate-700/80 rounded-xl p-3 shadow-xl backdrop-blur-md text-xs text-slate-200">
          <div className="font-bold text-slate-100 mb-1.5 border-b border-slate-800 pb-1">
            {dayData.date}
          </div>
          <div className="space-y-1">
            {dayData.hostel > 0 && (
              <div className="flex items-center justify-between gap-4 text-indigo-400">
                <span>Hostel Fee:</span>
                <span className="font-mono font-bold">{formatINR(dayData.hostel)}</span>
              </div>
            )}
            {dayData.mess > 0 && (
              <div className="flex items-center justify-between gap-4 text-emerald-400">
                <span>Mess Dining:</span>
                <span className="font-mono font-bold">{formatINR(dayData.mess)}</span>
              </div>
            )}
            {dayData.outside > 0 && (
              <div className="flex items-center justify-between gap-4 text-amber-400">
                <span>Outside Living:</span>
                <span className="font-mono font-bold">{formatINR(dayData.outside)}</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-4 font-bold text-white border-t border-slate-800 pt-1 mt-1">
              <span>Day Total:</span>
              <span className="font-mono">{formatINR(dayData.total)}</span>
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
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="dayLabel"
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#334155' }}
          />
          <YAxis
            stroke="#64748b"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#334155' }}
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
