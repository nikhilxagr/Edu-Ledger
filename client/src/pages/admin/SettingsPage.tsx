import React, { useState } from 'react';
import {
  Save,
  Home,
  UtensilsCrossed,
  Coins,
  Building,
  RefreshCw,
} from 'lucide-react';
import { useDemoData } from '../../context/DemoDataContext';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LiveSettingsPanel } from '../../components/admin/LiveSettingsPanel';

export const SettingsPage: React.FC = () => {
  const { appSettings, updateAppSettings } = useDemoData();

  const [defaultFee, setDefaultFee] = useState<number>(appSettings.defaultHostelFee);
  const [institutionName, setInstitutionName] = useState(appSettings.institutionName);
  const [hostelName, setHostelName] = useState(appSettings.hostelName);
  const [term, setTerm] = useState(appSettings.academicTerm);
  const [breakfastRate, setBreakfastRate] = useState(appSettings.defaultMealRates.breakfast);
  const [lunchRate, setLunchRate] = useState(appSettings.defaultMealRates.lunch);
  const [snacksRate, setSnacksRate] = useState(appSettings.defaultMealRates.snacks);
  const [dinnerRate, setDinnerRate] = useState(appSettings.defaultMealRates.dinner);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateAppSettings({
      defaultHostelFee: defaultFee,
      institutionName,
      hostelName,
      academicTerm: term,
      defaultMealRates: {
        breakfast: breakfastRate,
        lunch: lunchRate,
        snacks: snacksRate,
        dinner: dinnerRate,
      },
    });
  };

  const handleResetDefaults = () => {
    setDefaultFee(2600);
    setBreakfastRate(35);
    setLunchRate(70);
    setSnacksRate(25);
    setDinnerRate(65);
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Application Configuration & Financial Defaults"
        description="Global institutional defaults, standard meal rates, and baseline hostel accommodation fee rules"
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Hostel Fee Baseline Standard */}
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center shrink-0">
              <Home className="w-5 h-5 text-slate-800" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Default Hostel Accommodation Fee
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Baseline room fee applied when initializing new monthly billing periods
              </p>
            </div>
          </div>

          <div className="max-w-md pt-2">
            <Input
              label="Standard Monthly Hostel Fee (INR)"
              type="number"
              value={defaultFee}
              onChange={(e) => setDefaultFee(parseFloat(e.target.value) || 0)}
              helperText="Default: ₹2,600. Updating this baseline affects only new future periods and will never silently alter past records."
              required
            />
          </div>
        </div>

        {/* Section 2: Default Meal Rates for Per-Meal Billing */}
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Default Meal Rates (Per-Meal Billing Engine)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Unit prices pre-filled when administrators log dining hall meal attendance
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <Input
              label="Breakfast Rate (INR)"
              type="number"
              value={breakfastRate}
              onChange={(e) => setBreakfastRate(parseFloat(e.target.value) || 0)}
              required
            />
            <Input
              label="Lunch Rate (INR)"
              type="number"
              value={lunchRate}
              onChange={(e) => setLunchRate(parseFloat(e.target.value) || 0)}
              required
            />
            <Input
              label="Evening Snacks Rate (INR)"
              type="number"
              value={snacksRate}
              onChange={(e) => setSnacksRate(parseFloat(e.target.value) || 0)}
              required
            />
            <Input
              label="Dinner Rate (INR)"
              type="number"
              value={dinnerRate}
              onChange={(e) => setDinnerRate(parseFloat(e.target.value) || 0)}
              required
            />
          </div>
        </div>

        {/* Section 3: Institutional Metadata */}
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
              <Building className="w-5 h-5 text-blue-700" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Institutional Header Information
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Displayed on public dashboards, published monthly statements, and PDF exports
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <Input
              label="Institution Name"
              type="text"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              required
            />
            <Input
              label="Hostel Block Name"
              type="text"
              value={hostelName}
              onChange={(e) => setHostelName(e.target.value)}
              required
            />
            <Input
              label="Current Academic Term"
              type="text"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Section 4: Currency Standard */}
        <div className="p-6 rounded-2xl bg-white/95 border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-indigo-700 text-xs font-bold uppercase tracking-wider">
            <Coins className="w-4 h-4 text-indigo-600" />
            <span>Currency Standard Policy</span>
          </div>
          <h2 className="text-sm font-bold text-slate-900">
            Indian Rupee (INR - ₹) Formatting Standard
          </h2>
          <p className="text-xs text-slate-500">
            The platform is strictly locked to Indian Rupees (INR) using standard Indian numbering formatting (e.g. ₹2,600, ₹15,000, ₹1,25,000). Multi-currency toggles are deliberately omitted to adhere to project specifications.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
          <Button
            type="button"
            variant="outline"
            size="sm"
            iconLeft={<RefreshCw className="w-4 h-4" />}
            onClick={handleResetDefaults}
          >
            Reset Standard Defaults (₹2,600)
          </Button>

          <Button
            type="submit"
            variant="primary"
            size="md"
            iconLeft={<Save className="w-4 h-4" />}
          >
            Save Settings
          </Button>
        </div>
      </form>

      <LiveSettingsPanel />
    </div>
  );
};
