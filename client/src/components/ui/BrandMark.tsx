import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
};

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'sm', className = '' }) => {
  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#171717] dark:ring-1 dark:ring-white/15 ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M9.5 9.5H19.5M9.5 16H17.5M9.5 22.5H19.5M9.5 9.5V22.5"
          stroke="#FFFFFF"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="22.5" cy="16" r="2.2" fill="#10B981" />
        <path
          d="M22.5 10V13.8M22.5 18.2V22"
          stroke="#10B981"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
};
