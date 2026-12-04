import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Home } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="max-w-md mx-auto py-16 text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-neutral-100 border border-neutral-200 text-neutral-700 flex items-center justify-center mx-auto">
        <HelpCircle className="w-8 h-8" strokeWidth={1.5} />
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-neutral-500">
          Error 404 · Page Not Found
        </span>
        <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight">
          Page Does Not Exist
        </h1>
        <p className="text-xs text-neutral-600 max-w-sm mx-auto leading-relaxed">
          The requested URL does not match any route in Edu Ledger. Please verify the URL or return home.
        </p>
      </div>

      <div className="flex items-center justify-center gap-3 pt-2">
        <Link to="/">
          <Button variant="primary" size="sm" iconLeft={<Home className="w-4 h-4" strokeWidth={1.5} />}>
            Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
};
