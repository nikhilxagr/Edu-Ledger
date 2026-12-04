import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  message?: string;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  message = 'Loading data...',
  className = '',
}) => {
  return (
    <div className={`flex flex-col items-center justify-center p-12 text-center ${className}`}>
      <Loader2 className="w-7 h-7 text-neutral-700 animate-spin mb-3" strokeWidth={1.5} />
      <p className="text-xs font-medium text-neutral-500">
        {message}
      </p>
    </div>
  );
};
