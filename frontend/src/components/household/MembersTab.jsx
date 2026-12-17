import { useEffect, useState, useCallback } from 'react';
import {
  Copy,
  RefreshCw,
  Shield,
  UserMinus,
  Check,
  X,
  UserPlus,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../../api/axios';
import Card from '../ui/Card';
import Button from '../ui/Button';
import ConfirmDialog from '../ui/ConfirmDialog';
import SquishToggle from '../ui/SquishToggle';

export default function MembersTab({
  household,
  myRole,
  currentUserId,
  onHouseholdUpdated,
}) {
  const isAdmin = myRole === 'admin';
  const [requests, setRequests] = useState([]);
  const [loadingReq, setLoadingReq] = useState(false);
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [householdName, setHouseholdName] = useState(household.name || '');
  const [savingName, setSavingName] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [addingGuest, setAddingGuest] = useState(false);

  const handleAddGuest = async (e) => {
    e.preventDefault();
    if (guestName.trim().length < 2) {
      toast.error('Guest name must be at least 2 characters');
      return;
    }
    setAddingGuest(true);
    try {
      await api.post(`/households/${household._id}/members/guest`, {
        name: guestName.trim(),
      });
      toast.success('Guest roommate added');
      setGuestName('');
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add guest member'));
    } finally {
      setAddingGuest(false);
    }
  };

  useEffect(() => {
    setHouseholdName(household.name || '');
  }, [household.name]);

  const fetchRequests = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingReq(true);
    try {
      const res = await api.get(`/households/${household._id}/requests`);
      const pending = (res.data.data.requests || []).filter(
        (r) => r.status === 'pending'
      );
      setRequests(pending);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load join requests'));
    } finally {
      setLoadingReq(false);
    }
  }, [household._id, isAdmin]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      toast.success('Invite code copied!');
    } catch {
      toast.error('Could not copy invite code');
    }
  };

  const handleRegenerateCode = async () => {
    setRegenerating(true);
    try {
      const res = await api.post(
        `/households/${household._id}/regenerate-code`
      );
      toast.success(`New code: ${res.data.data.inviteCode}`);
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to regenerate invite code'));
    } finally {
      setRegenerating(false);
    }
  };

  const handleToggleAutoApprove = async () => {
    setTogglingAuto(true);
    try {
      await api.put(`/households/${household._id}/settings`, {
        autoApprove: !household.autoApprove,
      });
      toast.success(
        `Auto-approve ${!household.autoApprove ? 'enabled' : 'disabled'}`
      );
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update settings'));
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (householdName.trim().length < 2) {
      toast.error('Household name must be at least 2 characters');
      return;
    }
    setSavingName(true);
    try {
      await api.put(`/households/${household._id}/settings`, {
        name: householdName.trim(),
      });
      toast.success('Household name updated');
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update household name'));
    } finally {
      setSavingName(false);
    }
  };

  const handleRequestAction = async (requestId, status) => {
    try {
      await api.put(`/households/${household._id}/requests/${requestId}`, {
        status,
      });
      toast.success(`Request ${status}`);
      fetchRequests();
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update join request'));
    }
  };

  const handleRemoveMember = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      await api.delete(
        `/households/${household._id}/members/${removeTarget.userId}`
      );
      toast.success(`${removeTarget.name} removed`);
      setRemoveTarget(null);
      onHouseholdUpdated();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to remove member'));
    } finally {
      setRemoving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Admin Invite & Settings Panel */}
      {isAdmin && (
        <Card className="space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#172B4D] dark:text-white">
              Invite &amp; Household Settings
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400">
              Share your invite code with roommates or manage approval rules.
            </p>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#64748B]">
                Invite Code
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span className="rounded-xl border border-[#087F75]/20 bg-[#DDF4EE] px-3.5 py-1.5 font-mono text-lg font-bold tracking-widest text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                  {household.inviteCode}
                </span>
                <Button variant="secondary" size="sm" onClick={handleCopyCode}>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleRegenerateCode}
                  loading={regenerating}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Regenerate
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#EEF4F8]/60 px-4 py-2.5 text-sm text-[#172B4D] dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
              <SquishToggle
                checked={Boolean(household.autoApprove)}
                disabled={togglingAuto}
                onChange={handleToggleAutoApprove}
                ariaLabel="Auto-approve join requests"
              />
              <span>Auto-approve join requests</span>
            </div>
          </div>

          <form
            onSubmit={handleSaveName}
            className="flex flex-col gap-2 border-t border-[#E2E8F0]/80 pt-4 sm:flex-row sm:items-end dark:border-slate-800"
          >
            <div className="flex-1">
              <label className="mb-1 block text-xs font-medium text-[#526783] dark:text-slate-400">
                Household Name
              </label>
              <input
                type="text"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-sm text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            <Button
              type="submit"
              size="md"
              variant="secondary"
              loading={savingName}
            >
              Update Name
            </Button>
          </form>
        </Card>
      )}

      {/* Admin Pending Join Requests */}
      {isAdmin && (
        <Card className="space-y-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
            <UserPlus className="h-4 w-4 text-[#6D28D9] dark:text-indigo-400" />
            Pending Join Requests ({requests.length})
          </h3>
          {loadingReq ? (
            <p className="text-sm text-[#64748B]">Loading requests...</p>
          ) : requests.length === 0 ? (
            <p className="text-sm text-[#64748B] dark:text-slate-400">
              No pending join requests.
            </p>
          ) : (
            <ul className="divide-y divide-[#E2E8F0]/80 dark:divide-slate-800">
              {requests.map((req) => (
                <li
                  key={req._id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E5DDFB] text-xs font-bold text-[#6D28D9]">
                      {req.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[#172B4D] dark:text-white">
                        {req.name}
                      </p>
                      <p className="text-xs text-[#64748B]">{req.email}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleRequestAction(req._id, 'approved')}
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => handleRequestAction(req._id, 'rejected')}
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {/* Member List */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-[#172B4D] dark:text-white">
            <Users className="h-4 w-4 text-[#087F75] dark:text-[#2BB896]" />
            Members ({household.members?.length || 0})
          </h3>
          {isAdmin && (
            <form onSubmit={handleAddGuest} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Add guest roommate..."
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs text-[#172B4D] focus:border-[#087F75] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <Button size="sm" type="submit" loading={addingGuest}>
                <UserPlus className="h-3.5 w-3.5" />
                Add Guest
              </Button>
            </form>
          )}
        </div>
        <ul className="divide-y divide-[#E2E8F0]/80 dark:divide-slate-800">
          {(household.members || []).map((m) => {
            const isSelf = String(m.userId) === String(currentUserId);
            return (
              <li
                key={m.userId}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DDF4EE] text-xs font-bold text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]">
                    {m.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#172B4D] dark:text-white">
                        {m.name} {isSelf ? '(You)' : ''}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                          m.role === 'admin'
                            ? 'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                            : 'bg-[#EEF4F8] text-[#526783] dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {m.role === 'admin' && <Shield className="h-3 w-3" />}
                        {m.role}
                      </span>
                      {m.isGuest && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          Guest
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B]">{m.email}</p>
                  </div>
                </div>

                {isAdmin && !isSelf && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-[#D95D48] hover:bg-[#E88775]/15 dark:text-[#E88775]"
                    onClick={() => setRemoveTarget(m)}
                  >
                    <UserMinus className="h-4 w-4" />
                    Remove
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>

      <ConfirmDialog
        isOpen={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
        loading={removing}
        title="Remove Member"
        message={`Remove ${removeTarget?.name} from ${household.name}?`}
        confirmText="Remove"
      />
    </div>
  );
}
