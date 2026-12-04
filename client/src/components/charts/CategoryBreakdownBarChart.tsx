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
      <div className="h-48 flex items-center justify-center text-xs text-neutral-500">
        No outside expenses recorded for this month
      </div>
    );
  }

  const categoryColors = [
    '#4f46e5', // Indigo
    '#2563eb', // Blue
    '#0891b2', // Cyan
    '#059669', // Emerald
    '#d97706', // Amber
    '#db2777', // Pink
    '#7c3aed', // Violet
  ];

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload as CategoryItem;
      return (
        <div className="bg-white border border-neutral-200 rounded-xl p-2.5 shadow-sm text-xs text-neutral-900">
          <div className="font-semibold text-neutral-900">{item.label}</div>
          <div className="mt-1 font-mono tabular-nums text-sm text-neutral-900 font-semibold">
            {formatINR(item.amount)}
            <span className="text-xs text-neutral-500 ml-1.5 font-sans font-normal">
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
