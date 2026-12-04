import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX, ArrowLeft, Home } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const UnauthorizedPage: React.FC = () => {
  return (
    <div className="max-w-md mx-auto py-16 text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto">
        <ShieldX className="w-8 h-8" strokeWidth={1.5} />
      </div>

      <div className="space-y-2">
        <span className="text-xs font-medium text-rose-700">
          Access Denied · HTTP 403
        </span>
        <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight">
          Admin Authorization Required
        </h1>
        <p className="text-xs text-neutral-600 max-w-sm mx-auto leading-relaxed">
          Viewing expense summaries and downloading reports stays open to everyone. Administrative editing requires verified Admin credentials.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link to="/dashboard" className="w-full sm:w-auto">
          <Button variant="outline" size="sm" fullWidth iconLeft={<Home className="w-4 h-4" strokeWidth={1.5} />}>
            User Overview
          </Button>
        </Link>
        <Link to="/admin/login" className="w-full sm:w-auto">
          <Button variant="primary" size="sm" fullWidth iconLeft={<ArrowLeft className="w-4 h-4" strokeWidth={1.5} />}>
            Admin Login
          </Button>
        </Link>
      </div>
    </div>
  );
};
