import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, MailCheck, Trash2, User } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import ConfirmDialog from '../components/ui/ConfirmDialog';

const AVATAR_PRESETS = ['#087F75', '#2563EB', '#7C3AED', '#D97706', '#DC2626', '#0F766E'];

export default function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [avatar, setAvatar] = useState(user?.avatar || '#087F75');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const [verifyCode, setVerifyCode] = useState('');
  const [devVerifyCode, setDevVerifyCode] = useState('');
  const [requestingVerify, setRequestingVerify] = useState(false);
  const [confirmingVerify, setConfirmingVerify] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      toast.error('Name must be at least 2 characters');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api.put('/auth/profile', {
        name: name.trim(),
        avatar,
      });
      updateUser(res.data.data.user);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    setSavingPassword(true);
    try {
      await api.put('/auth/password', { currentPassword, newPassword });
      toast.success('Password changed');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not change password'));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleRequestVerification = async () => {
    setRequestingVerify(true);
    try {
      const res = await api.post('/auth/verify-email/request');
      const devToken = res.data?.data?.devToken;
      if (devToken) setDevVerifyCode(devToken);
      toast.success('Verification code sent');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to request verification'));
    } finally {
      setRequestingVerify(false);
    }
  };

  const handleConfirmVerification = async (e) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setConfirmingVerify(true);
    try {
      const res = await api.post('/auth/verify-email/confirm', {
        token: verifyCode.trim(),
      });
      updateUser(res.data.data.user);
      setDevVerifyCode('');
      setVerifyCode('');
      toast.success('Email verified!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Invalid verification code'));
    } finally {
      setConfirmingVerify(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.delete('/auth/me');
      toast.success('Account deleted');
      logout();
      navigate('/login');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete account'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 items-center justify-center rounded-full text-base font-bold text-white"
            style={{ backgroundColor: avatar.startsWith('#') ? avatar : '#087F75' }}
          >
            {(name || user?.name || 'F').charAt(0).toUpperCase()}
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#172B4D] dark:text-white">
              <User className="h-4 w-4 text-[#087F75]" />
              Profile & Avatar
            </h2>
            <p className="text-xs text-[#64748B]">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <Input
            label="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[#172B4D] dark:text-slate-300">
              Avatar Color
            </label>
            <div className="flex flex-wrap gap-2">
              {AVATAR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setAvatar(color)}
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    avatar === color
                      ? 'scale-110 border-[#172B4D] dark:border-white'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color }}
                  aria-label={`Select color ${color}`}
                />
              ))}
            </div>
          </div>
          <Button type="submit" loading={savingProfile}>
            Save Profile
          </Button>
        </form>
      </Card>

      {/* Email Verification */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
            <MailCheck className="h-4 w-4 text-[#087F75]" />
            Email Verification
          </h3>
          {user?.emailVerified ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF4EE] px-2.5 py-0.5 text-xs font-semibold text-[#087F75]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          ) : (
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              Unverified
            </span>
          )}
        </div>
        {!user?.emailVerified && (
          <div className="space-y-3">
            <Button
              size="sm"
              variant="secondary"
              loading={requestingVerify}
              onClick={handleRequestVerification}
            >
              Send Verification Code
            </Button>
            {devVerifyCode && (
              <p className="text-xs text-[#087F75] dark:text-[#2BB896]">
                Dev verification code: <strong>{devVerifyCode}</strong>
              </p>
            )}
            <form onSubmit={handleConfirmVerification} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter verification code"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                className="flex-1 rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <Button type="submit" size="sm" loading={confirmingVerify}>
                Verify
              </Button>
            </form>
          </div>
        )}
      </Card>

      {/* Change Password */}
      <Card className="space-y-4">
        <h3 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
          <KeyRound className="h-4 w-4 text-[#087F75]" />
          Change Password
        </h3>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <Input
            label="Current Password"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            label="New Password (min 6 chars)"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Button type="submit" loading={savingPassword}>
            Update Password
          </Button>
        </form>
      </Card>

      {/* Danger Zone */}
      <Card className="flex flex-wrap items-center justify-between gap-3 border-[#E88775]/40">
        <div>
          <h3 className="text-base font-semibold text-[#C94F3B] dark:text-[#E88775]">
            Delete Account
          </h3>
          <p className="text-xs text-[#64748B]">
            Permanently remove your account and household memberships.
          </p>
        </div>
        <Button variant="danger" onClick={() => setDeleteOpen(true)}>
          <Trash2 className="h-4 w-4" />
          Delete Account
        </Button>
      </Card>

      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        loading={deleting}
        title="Delete Your Account"
        message="This action cannot be undone. Are you sure you want to permanently delete your account?"
        confirmText="Delete Account"
      />
    </div>
  );
}
