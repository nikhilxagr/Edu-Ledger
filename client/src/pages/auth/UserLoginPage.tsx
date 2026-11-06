import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, Lock, Mail, AlertCircle, Info } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';

export const UserLoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const { loginAsStudent } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !email.includes('@')) {
      setError('Please enter a valid student email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must contain at least 6 characters.');
      return;
    }

    try {
      setIsLoading(true);
      await loginAsStudent(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto py-12 px-4">
      <div className="p-8 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 flex items-center justify-center font-bold text-xl mx-auto mb-2 shadow-sm">
            <LogIn className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-100 tracking-tight">
            Student Login
          </h1>
          <p className="text-xs text-slate-400">
            Sign in to view published verified expense statements & personal profile
          </p>
        </div>

        {/* Student portal info banner */}
        <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700 text-xs text-slate-300 flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 text-slate-400 mt-0.5" />
          <span className="text-slate-300 text-[11px] leading-relaxed">
            Enter your student college credentials to access your individual hostel fee statement and mess expense summaries.
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/40 text-xs text-rose-300 flex items-center gap-2" role="alert">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="College Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="aarav.sharma@college.edu"
            leftAddon={<Mail className="w-4 h-4" />}
            required
          />

          <div>
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              leftAddon={<Lock className="w-4 h-4" />}
              rightAddon={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="hover:text-slate-200 transition"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              required
            />
            <div className="text-right mt-1.5">
              <button
                type="button"
                onClick={() => setForgotModalOpen(true)}
                className="text-[11px] text-indigo-400 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
          >
            Sign In to Dashboard
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-800 text-center text-xs text-slate-400 space-y-2">
          <div>
            Don't have an account?{' '}
            <Link to="/signup" className="text-indigo-400 hover:underline font-semibold">
              Create an account
            </Link>
          </div>
          <div>
            Are you a warden / administrator?{' '}
            <Link to="/admin/login" className="text-slate-300 hover:text-indigo-400 hover:underline">
              Super Admin Portal &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Forgot Password Placeholder Modal */}
      <Modal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        title="Password Recovery"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs text-slate-300">
          <p>
            Password reset emails are handled by the university identity server. In this Phase 1 prototype, you can log in directly using any sample password.
          </p>
          <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-slate-400">
            Backend SMTP integration will be connected in Phase 3.
          </div>
          <Button variant="primary" size="sm" fullWidth onClick={() => setForgotModalOpen(false)}>
            Close
          </Button>
        </div>
      </Modal>
    </div>
  );
};
