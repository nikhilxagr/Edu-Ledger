import React from 'react';

export type BadgeVariant =
  | 'paid'
  | 'pending'
  | 'waived'
  | 'published'
  | 'draft'
  | 'active'
  | 'suspended'
  | 'fixed'
  | 'per_meal'
  | 'info';

interface StatusBadgeProps {
  status: string;
  variant?: BadgeVariant;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, variant, className = '' }) => {
  const norm = (variant || status.toLowerCase()) as BadgeVariant;

  const styles: Record<BadgeVariant, { bg: string; text: string; dot: string; label: string }> = {
    paid: {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800 font-bold',
      dot: 'bg-emerald-500',
      label: 'Paid',
    },
    active: {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800 font-bold',
      dot: 'bg-emerald-500',
      label: 'Active',
    },
    published: {
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800 font-bold',
      dot: 'bg-emerald-500',
      label: 'Published',
    },
    pending: {
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-800 font-bold',
      dot: 'bg-amber-500',
      label: 'Pending',
    },
    draft: {
      bg: 'bg-neutral-100 border-neutral-200',
      text: 'text-neutral-700 font-medium',
      dot: 'bg-neutral-400',
      label: 'Draft',
    },
    waived: {
      bg: 'bg-neutral-100 border-neutral-200',
      text: 'text-neutral-700 font-medium',
      dot: 'bg-neutral-400',
      label: 'Waived',
    },
    suspended: {
      bg: 'bg-rose-50 border-rose-200',
      text: 'text-rose-700 font-medium',
      dot: 'bg-rose-500',
      label: 'Suspended',
    },
    fixed: {
      bg: 'bg-purple-50 border-purple-200',
      text: 'text-purple-800 font-medium',
      dot: 'bg-purple-500',
      label: 'Fixed Monthly Plan',
    },
    per_meal: {
      bg: 'bg-sky-50 border-sky-200',
      text: 'text-sky-800 font-medium',
      dot: 'bg-sky-500',
      label: 'Per-Meal Dynamic',
    },
    info: {
      bg: 'bg-neutral-100 border-neutral-200',
      text: 'text-neutral-800 font-medium',
      dot: 'bg-neutral-400',
      label: status,
    },
  };

  const current = styles[norm] || styles.info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 ${current.bg} ${current.text} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
      {current.label || status}
    </span>
  );
};
