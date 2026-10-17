import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Home } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="max-w-md mx-auto py-16 text-center space-y-6">
      <div className="w-16 h-16 rounded-3xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold mx-auto shadow-xl">
        <HelpCircle className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-400">
          Error 404 &bull; Page Not Found
        </span>
        <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
          Page Does Not Exist
        </h1>
        <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
          The requested URL does not match any route in Student Spend Tracker. Please verify the URL or return home.
        </p>
      </div>

      <div className="flex items-center justify-center gap-3 pt-2">
        <Link to="/">
          <Button variant="primary" size="sm" iconLeft={<Home className="w-4 h-4" />}>
            Back to Home
          </Button>
        </Link>
      </div>
    </div>
  );
};
