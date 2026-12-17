import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data?.data?.devToken) {
        setDevToken(res.data.data.devToken);
      }
      toast.success('If that email exists, a reset code was sent.');
      setStep(2);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to request reset code'));
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, token, password });
      toast.success('Password reset! Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid or expired reset code'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fairshare-canvas flex min-h-screen items-center justify-center p-4">
      <div className="glass-card w-full max-w-md rounded-3xl p-8">
        <img
          src="/logo.jpg"
          alt="Fairshare"
          className="mb-4 h-16 w-auto rounded-2xl bg-white p-1.5 object-contain shadow-sm"
        />
        <h1 className="text-xl font-bold text-[#172B4D] dark:text-white">
          Reset Password
        </h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-slate-400">
          {step === 1
            ? 'Enter your email to receive a 6-character reset code.'
            : 'Enter the reset code and your new password.'}
        </p>

        {step === 1 ? (
          <form onSubmit={handleRequestCode} className="mt-5 space-y-4">
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button type="submit" loading={loading} className="w-full" size="lg">
              Send Reset Code
            </Button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="mt-5 space-y-4">
            {devToken && (
              <div className="rounded-xl bg-[#DDF4EE] px-3 py-2 text-xs text-[#087F75]">
                Dev reset code: <strong>{devToken}</strong>
              </div>
            )}
            <Input
              label="Reset Code"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" loading={loading} className="w-full" size="lg">
              Reset Password
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-[#64748B]">
          <Link to="/login" className="font-semibold text-[#087F75] hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
