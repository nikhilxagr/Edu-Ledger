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
    <div className={`inline-flex items-center gap-2 sm:gap-3 bg-white border border-neutral-200 rounded-xl px-2.5 sm:px-3 py-1 sm:py-1.5 ${className}`}>
      <div className="hidden sm:flex items-center gap-2 text-neutral-500">
        <Calendar className="w-4 h-4 text-neutral-700" strokeWidth={1.5} />
        <span className="text-xs font-medium text-neutral-600">
          Period
        </span>
      </div>

      <div className="relative">
        <select
          value={activePeriod}
          onChange={(e) => setActivePeriod(e.target.value)}
          className="appearance-none bg-neutral-50 text-neutral-900 text-xs sm:text-sm font-medium rounded-lg pl-2.5 sm:pl-3 pr-7 sm:pr-8 py-1.5 border border-neutral-200 hover:border-neutral-300 focus:outline-none focus:ring-2 focus:ring-neutral-900 cursor-pointer tabular-nums"
          aria-label="Select Billing Month"
        >
          {availablePeriods.map((period) => (
            <option key={period} value={period} className="bg-white text-neutral-900">
              {formatPeriodLabel(period)} {periodConfigs[period]?.isPublished ? '(Published)' : '(Draft)'}
            </option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 text-neutral-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
      </div>

      {showPublicationBadge && (
        <StatusBadge
          status={isPublished ? 'Published' : 'Draft'}
          variant={isPublished ? 'published' : 'draft'}
          className="hidden sm:inline-flex"
        />
      )}
    </div>
  );
};
