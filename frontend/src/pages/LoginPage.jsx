import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useHousehold } from '../context/HouseholdContext';
import { getErrorMessage } from '../api/axios';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { fetchHouseholdsList } = useHousehold();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/households" replace />;
  }

  const validate = () => {
    const next = {};
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Please enter a valid email address';
    }
    if (!password) {
      next.password = 'Password is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      const list = await fetchHouseholdsList();
      toast.success('Welcome back!');
      if (list.length > 0) {
        navigate(`/households/${list[0]._id}/dashboard`);
      } else {
        navigate('/households');
      }
    } catch (err) {
      const msg = getErrorMessage(err, 'Login failed');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="splitnest-canvas flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="fixed right-4 top-4 rounded-full border border-[#E2E8F0] bg-white/85 p-2.5 text-[#526783] shadow-glass-sm backdrop-blur-md hover:text-[#172B4D] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      >
        {theme === 'dark' ? (
          <Sun className="h-5 w-5 text-amber-400" />
        ) : (
          <Moon className="h-5 w-5" />
        )}
      </button>

      <div className="glass-surface w-full max-w-md rounded-3xl p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
            >
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
              <path d="M9.5 21v-5.5a2.5 2.5 0 0 1 5 0V21" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172B4D] dark:text-white">
              SplitNest
            </h1>
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              Sign in to your household budget
            </p>
          </div>
        </div>

        {serverError && (
          <div className="mb-4 rounded-xl border border-[#E88775]/50 bg-[#FDF2F0] px-4 py-3 text-sm text-[#B94635] dark:bg-rose-950/40 dark:text-rose-300">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Email"
            name="email"
            type="email"
            placeholder="demo1@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
            autoComplete="email"
          />
          <Input
            label="Password"
            name="password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
            autoComplete="current-password"
          />
          <Button
            type="submit"
            loading={submitting}
            className="w-full"
            size="lg"
          >
            Sign In
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-[#64748B] dark:text-slate-400">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            className="font-semibold text-[#087F75] hover:underline dark:text-[#2BB896]"
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
