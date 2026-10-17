import React from 'react';
import { CurrencyDisplay } from './CurrencyDisplay';
import { StatusBadge, BadgeVariant } from './StatusBadge';

interface StatCardProps {
  title: string;
  amount: number;
  subtitle?: string;
  icon: React.ReactNode;
  iconBgColor?: string;
  statusBadge?: {
    text: string;
    variant: BadgeVariant;
  };
  highlight?: boolean;
  alert?: boolean;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  amount,
  subtitle,
  icon,
  iconBgColor = 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20',
  statusBadge,
  highlight = false,
  alert = false,
}) => {
  let borderStyle = 'border-slate-800/80 bg-slate-900/90';
  if (highlight) {
    borderStyle = 'border-indigo-500/40 bg-gradient-to-br from-indigo-950/40 via-slate-900/90 to-slate-900/90';
  } else if (alert) {
    borderStyle = 'border-rose-500/40 bg-gradient-to-br from-rose-950/30 via-slate-900/90 to-slate-900/90';
  }

  return (
    <div className={`p-5 rounded-2xl border ${borderStyle} shadow-lg shadow-black/20 backdrop-blur-sm transition-all duration-200 hover:border-slate-700/80`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-base ${iconBgColor}`}>
          {icon}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 mb-2">
        <CurrencyDisplay amount={amount} size="xl" />
        {statusBadge && (
          <StatusBadge status={statusBadge.text} variant={statusBadge.variant} />
        )}
      </div>

      {subtitle && (
        <p className="text-xs text-slate-400 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
};
