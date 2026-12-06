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
      className={`inline-flex items-center justify-center shrink-0 overflow-hidden bg-neutral-900 ${SIZE_CLASSES[size]} ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M16 9.5V22.5"
          stroke="#FFFFFF"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 9.5C13.7 8.4 10.6 8.4 8.25 9.5V21.75C10.6 20.65 13.7 20.65 16 21.75"
          stroke="#FFFFFF"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 9.5C18.3 8.4 21.4 8.4 23.75 9.5V21.75C21.4 20.65 18.3 20.65 16 21.75"
          stroke="#FFFFFF"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M18.75 13.25H21.25M18.75 16.5H21.25M10.75 13.25H13.25"
          stroke="#10B981"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
};
