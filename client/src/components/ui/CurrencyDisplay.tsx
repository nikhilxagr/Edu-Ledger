import React from 'react';
import { formatINR } from '../../utils/currency';

interface CurrencyDisplayProps {
  amount: number;
  showDecimals?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  colored?: boolean;
}

export const CurrencyDisplay: React.FC<CurrencyDisplayProps> = ({
  amount,
  showDecimals = false,
  className = '',
  size = 'md',
  colored = false,
}) => {
  const formatted = formatINR(amount, showDecimals);

  const sizeClasses = {
    sm: 'text-sm font-semibold',
    md: 'text-base font-bold',
    lg: 'text-xl font-bold tracking-tight',
    xl: 'text-2xl sm:text-3xl font-extrabold tracking-tight',
    '2xl': 'text-3xl sm:text-4xl font-extrabold tracking-tight',
  };

  let colorClass = 'text-slate-100';
  if (colored) {
    if (amount > 0) colorClass = 'text-emerald-400';
    else if (amount < 0) colorClass = 'text-rose-400';
    else colorClass = 'text-slate-400';
  }

  return (
    <span className={`font-mono tabular-nums inline-flex items-baseline ${sizeClasses[size]} ${colorClass} ${className}`}>
      {formatted}
    </span>
  );
};
