import React from 'react';
import { Calendar, ChevronDown } from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { StatusBadge } from './StatusBadge';

interface MonthSelectorProps {
  className?: string;
  showPublicationBadge?: boolean;
}

export const MonthSelector: React.FC<MonthSelectorProps> = ({
  className = '',
  showPublicationBadge = true,
}) => {
  const { activePeriod, setActivePeriod, availablePeriods, periodConfigs } = useDemoData();

  const formatPeriodLabel = (p: string) => {
    const [year, month] = p.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const currentConfig = periodConfigs[activePeriod];
  const isPublished = currentConfig?.isPublished ?? false;

  return (
    <div className={`inline-flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 shadow-sm ${className}`}>
      <div className="flex items-center gap-2 text-slate-400">
        <Calendar className="w-4 h-4 text-indigo-400" />
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          Period:
        </span>
      </div>

      <div className="relative">
        <select
          value={activePeriod}
          onChange={(e) => setActivePeriod(e.target.value)}
          className="appearance-none bg-slate-800/90 text-slate-100 text-sm font-semibold rounded-lg pl-3 pr-8 py-1.5 border border-slate-700/80 hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          aria-label="Select Billing Month"
        >
          {availablePeriods.map((period) => (
            <option key={period} value={period} className="bg-slate-900 text-slate-100">
              {formatPeriodLabel(period)} {periodConfigs[period]?.isPublished ? '✓' : '(Draft)'}
            </option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
      </div>

      {showPublicationBadge && (
        <StatusBadge
          status={isPublished ? 'Published' : 'Draft'}
          variant={isPublished ? 'published' : 'draft'}
        />
      )}
    </div>
  );
};
