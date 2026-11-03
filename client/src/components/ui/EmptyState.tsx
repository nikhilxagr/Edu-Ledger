import React from 'react';
import { Inbox } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 text-center bg-neutral-50 border border-dashed border-neutral-200 rounded-2xl ${className}`}
    >
      <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-neutral-500 mb-3 border border-neutral-200">
        {icon || <Inbox className="w-6 h-6" strokeWidth={1.5} />}
      </div>
      <h3 className="text-base font-medium text-neutral-900 mb-1">{title}</h3>
      <p className="text-xs text-neutral-600 max-w-sm mb-4 leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" size="sm" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
