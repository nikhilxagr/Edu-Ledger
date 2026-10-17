import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldX, ArrowLeft, Home } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const UnauthorizedPage: React.FC = () => {
  return (
    <div className="max-w-md mx-auto py-16 text-center space-y-6">
      <div className="w-16 h-16 rounded-3xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center font-bold mx-auto shadow-xl">
        <ShieldX className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
          Access Denied &bull; HTTP 403
        </span>
        <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
          Super Admin Authorization Required
        </h1>
        <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
          You are currently signed in with read-only student permissions. Administrative mutations (configuring hostel fees, mess billing, and budgets) require a verified Super Admin claim.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <Link to="/dashboard" className="w-full sm:w-auto">
          <Button variant="outline" size="sm" fullWidth iconLeft={<Home className="w-4 h-4" />}>
            Public Dashboard
          </Button>
        </Link>
        <Link to="/admin/login" className="w-full sm:w-auto">
          <Button variant="primary" size="sm" fullWidth iconLeft={<ArrowLeft className="w-4 h-4" />}>
            Super Admin Login
          </Button>
        </Link>
      </div>
    </div>
  );
};
