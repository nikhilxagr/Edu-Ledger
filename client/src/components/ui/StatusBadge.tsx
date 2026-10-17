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
      bg: 'bg-emerald-500/10 border-emerald-500/20',
      text: 'text-emerald-400',
      dot: 'bg-emerald-400',
      label: 'Paid',
    },
    active: {
      bg: 'bg-emerald-500/10 border-emerald-500/20',
      text: 'text-emerald-400',
      dot: 'bg-emerald-400',
      label: 'Active',
    },
    published: {
      bg: 'bg-emerald-500/10 border-emerald-500/20',
      text: 'text-emerald-400',
      dot: 'bg-emerald-400',
      label: 'Published',
    },
    pending: {
      bg: 'bg-amber-500/10 border-amber-500/20',
      text: 'text-amber-400',
      dot: 'bg-amber-400',
      label: 'Pending',
    },
    draft: {
      bg: 'bg-slate-500/10 border-slate-500/20',
      text: 'text-slate-400',
      dot: 'bg-slate-400',
      label: 'Draft',
    },
    waived: {
      bg: 'bg-indigo-500/10 border-indigo-500/20',
      text: 'text-indigo-400',
      dot: 'bg-indigo-400',
      label: 'Waived',
    },
    suspended: {
      bg: 'bg-rose-500/10 border-rose-500/20',
      text: 'text-rose-400',
      dot: 'bg-rose-400',
      label: 'Suspended',
    },
    fixed: {
      bg: 'bg-purple-500/10 border-purple-500/20',
      text: 'text-purple-400',
      dot: 'bg-purple-400',
      label: 'Fixed Monthly Plan',
    },
    per_meal: {
      bg: 'bg-cyan-500/10 border-cyan-500/20',
      text: 'text-cyan-400',
      dot: 'bg-cyan-400',
      label: 'Per-Meal Dynamic',
    },
    info: {
      bg: 'bg-blue-500/10 border-blue-500/20',
      text: 'text-blue-400',
      dot: 'bg-blue-400',
      label: status,
    },
  };

  const current = styles[norm] || styles.info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${current.bg} ${current.text} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${current.dot}`} />
      {current.label || status}
    </span>
  );
};
