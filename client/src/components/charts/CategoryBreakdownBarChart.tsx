import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { formatINR } from '../../utils/currency';

interface CategoryItem {
  category: string;
  label: string;
  amount: number;
  percentage: number;
}

interface CategoryBreakdownBarChartProps {
  data: CategoryItem[];
  height?: number;
}

export const CategoryBreakdownBarChart: React.FC<CategoryBreakdownBarChartProps> = ({
  data,
  height = 260,
}) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-slate-500">
        No outside expenses recorded for this month.
      </div>
    );
  }

  const categoryColors = [
    '#6366f1', // Indigo
    '#3b82f6', // Blue
    '#06b6d4', // Cyan
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ec4899', // Pink
    '#8b5cf6', // Violet
  ];

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload as CategoryItem;
      return (
        <div className="bg-slate-900 border border-slate-700 rounded-xl p-2.5 shadow-xl text-xs text-slate-100">
          <div className="font-bold text-slate-200">{item.label}</div>
          <div className="mt-1 font-mono text-sm text-indigo-400 font-bold">
            {formatINR(item.amount)}
            <span className="text-xs text-slate-400 ml-1.5 font-sans font-normal">
              ({item.percentage}% of outside spend)
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          layout="vertical"
          data={data}
          margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
        >
          <XAxis type="number" stroke="#64748b" fontSize={11} tickFormatter={(val) => `₹${val}`} />
          <YAxis
            type="category"
            dataKey="label"
            stroke="#94a3b8"
            fontSize={11}
            tickLine={false}
            width={120}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
            {data.map((_, index) => (
              <Cell key={`bar-${index}`} fill={categoryColors[index % categoryColors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
