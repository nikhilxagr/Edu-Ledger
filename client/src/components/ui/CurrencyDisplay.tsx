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
    sm: 'text-sm font-medium',
    md: 'text-base font-medium',
    lg: 'text-xl font-semibold tracking-tight',
    xl: 'text-2xl sm:text-3xl font-semibold tracking-tight',
    '2xl': 'text-3xl sm:text-4xl font-semibold tracking-tight',
  };

  let colorClass = 'text-neutral-900';
  if (colored) {
    if (amount > 0) colorClass = 'text-emerald-700';
    else if (amount < 0) colorClass = 'text-rose-700';
    else colorClass = 'text-neutral-500';
  }

  return (
    <span className={`font-mono tabular-nums inline-flex items-baseline ${sizeClasses[size]} ${colorClass} ${className}`}>
      {formatted}
    </span>
  );
};
