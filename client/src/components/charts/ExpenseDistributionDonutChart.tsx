import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';
import { formatINR } from '../../utils/currency';

interface ExpenseDistributionDonutChartProps {
  hostelFee: number;
  messExpense: number;
  outsideExpense: number;
  height?: number;
}

export const ExpenseDistributionDonutChart: React.FC<ExpenseDistributionDonutChartProps> = ({
  hostelFee,
  messExpense,
  outsideExpense,
  height = 240,
}) => {
  const data = [
    { name: 'Hostel Accommodation', value: hostelFee, color: '#6366f1' }, // Indigo
    { name: 'Hostel Mess Dining', value: messExpense, color: '#10b981' }, // Emerald
    { name: 'Outside Living Spend', value: outsideExpense, color: '#f59e0b' }, // Amber
  ].filter((item) => item.value > 0);

  const total = hostelFee + messExpense + outsideExpense;

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
      return (
        <div className="bg-white border border-neutral-200 rounded-xl p-2.5 shadow-sm text-xs text-neutral-900">
          <div className="font-semibold flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
            {item.name}
          </div>
          <div className="mt-1 font-mono tabular-nums text-sm text-neutral-900">
            {formatINR(item.value)} <span className="text-xs text-neutral-500">({pct}%)</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4 w-full">
      <div className="w-full sm:w-1/2" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              innerRadius={55}
              outerRadius={85}
              paddingAngle={3}
              dataKey="value"
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
              ))}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="w-full sm:w-1/2 space-y-2.5">
        {data.map((item) => {
          const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
              <div
                key={item.name}
                className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-neutral-700 truncate font-medium">{item.name}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono tabular-nums font-semibold text-neutral-900 block">{formatINR(item.value)}</span>
                  <span className="text-[10px] text-neutral-500">{pct}% of total</span>
                </div>
              </div>
          );
        })}
      </div>
    </div>
  );
};
