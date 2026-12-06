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
  iconBgColor = 'bg-neutral-100 text-neutral-800 border border-neutral-200',
  statusBadge,
  highlight = false,
  alert = false,
}) => {
  let cardStyles = 'bg-white border border-neutral-200 hover:border-neutral-300';
  if (highlight) {
    cardStyles = 'bg-neutral-50 border border-neutral-300 hover:border-neutral-400';
  } else if (alert) {
    cardStyles = 'bg-rose-50/70 border border-rose-200';
  }

  return (
    <div className={`p-5 rounded-xl transition-colors duration-150 ${cardStyles}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-neutral-500">
          {title}
        </span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm ${iconBgColor}`}>
          {icon}
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 mb-2">
        <CurrencyDisplay amount={amount} size="xl" className="text-neutral-900" />
        {statusBadge && (
          <StatusBadge status={statusBadge.text} variant={statusBadge.variant} />
        )}
      </div>

      {subtitle && (
        <p className="text-xs text-neutral-500 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
};
