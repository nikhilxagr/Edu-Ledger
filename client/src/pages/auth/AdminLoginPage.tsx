import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Shield, Lock, Mail, Eye, EyeOff, AlertCircle, ArrowLeft, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

export const AdminLoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { loginAsAdmin } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email) {
      setError('Administrative email is required.');
      return;
    }
    if (!password) {
      setError('Administrative password is required.');
      return;
    }

    try {
      setIsLoading(true);
      await loginAsAdmin(email, password);
      navigate('/admin');
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4">
      <div className="p-8 rounded-2xl bg-white border border-neutral-200 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-neutral-900 text-white flex items-center justify-center mx-auto mb-2">
            <Shield className="w-6 h-6" strokeWidth={1.5} />
          </div>
          <div className="inline-block px-2.5 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200 text-xs font-medium">
            Edu Ledger · Admin Only
          </div>
          <h1 className="text-2xl font-semibold text-neutral-900 tracking-tight">
            Admin Sign In
          </h1>
          <p className="text-xs text-neutral-600">
            Manage hostel fees, daily meals, outside expenses, and budgets. Public viewers do not need an account.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-xs text-neutral-700 space-y-1">
          <div className="flex items-center gap-2 text-neutral-900 font-medium">
            <KeyRound className="w-4 h-4 shrink-0 text-neutral-600" strokeWidth={1.5} />
            <span>Protected Admin Access</span>
          </div>
          <p className="text-neutral-600 text-[11px] leading-relaxed">
            Public self-signup is disabled. Only verified administrator credentials can enter the management workspace.
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Admin Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@eduledger.local"
            leftAddon={<Mail className="w-4 h-4 text-neutral-400" strokeWidth={1.5} />}
            required
          />

          <Input
            label="Admin Password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            leftAddon={<Lock className="w-4 h-4 text-neutral-400" strokeWidth={1.5} />}
            rightAddon={
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="text-neutral-500 hover:text-neutral-900 transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.5} /> : <Eye className="w-4 h-4" strokeWidth={1.5} />}
              </button>
            }
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
          >
            Sign In to Admin Console
          </Button>
        </form>

        <div className="pt-4 border-t border-neutral-200 text-center">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-neutral-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
            Return to User Expense Overview
          </Link>
        </div>
      </div>
    </div>
  );
};
