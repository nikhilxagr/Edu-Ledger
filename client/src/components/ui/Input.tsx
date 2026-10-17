import React, { forwardRef } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftAddon?: React.ReactNode;
  rightAddon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftAddon, rightAddon, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
            {label}
          </label>
        )}

        <div className="relative rounded-xl shadow-sm">
          {leftAddon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 text-sm">
              {leftAddon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            className={`w-full rounded-xl bg-slate-900 border text-slate-100 placeholder-slate-500 text-sm py-2 px-3.5 focus-ring transition-colors ${
              leftAddon ? 'pl-9' : ''
            } ${rightAddon ? 'pr-9' : ''} ${
              error ? 'border-rose-500 focus:border-rose-500' : 'border-slate-800 hover:border-slate-700 focus:border-indigo-500'
            } ${className}`}
            {...props}
          />

          {rightAddon && (
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 text-sm">
              {rightAddon}
            </div>
          )}
        </div>

        {error ? (
          <p className="mt-1.5 text-xs text-rose-400 font-medium" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="mt-1.5 text-xs text-slate-500">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
