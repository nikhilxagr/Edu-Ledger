import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useDemoData();

  if (toasts.length === 0) return null;

  const icons = {
    success: <CheckCircle2 className="w-5 h-5 text-emerald-700" strokeWidth={1.5} />,
    error: <AlertCircle className="w-5 h-5 text-rose-700" strokeWidth={1.5} />,
    warning: <AlertTriangle className="w-5 h-5 text-amber-700" strokeWidth={1.5} />,
    info: <Info className="w-5 h-5 text-neutral-700" strokeWidth={1.5} />,
  };

  const borders = {
    success: 'border-emerald-200',
    error: 'border-rose-200',
    warning: 'border-amber-200',
    info: 'border-neutral-200',
  };

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 p-4 bg-white border ${borders[toast.type]} rounded-xl shadow-lg text-neutral-900 transition-opacity duration-200`}
        >
          <div className="shrink-0 pt-0.5">{icons[toast.type]}</div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-semibold text-neutral-900">{toast.title}</h4>
            {toast.message && (
              <p className="text-xs text-neutral-600 mt-0.5 break-words">
                {toast.message}
              </p>
            )}
          </div>
          <button
            onClick={() => removeToast(toast.id)}
            className="shrink-0 p-1 rounded-md text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 transition-colors"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      ))}
    </div>
  );
};
