import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, UserPlus, Users, ArrowRight, Shield, Home } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import EmptyState from '../components/ui/EmptyState';
import { SkeletonCard } from '../components/ui/Loader';

export default function HouseholdsPage() {
  const { user } = useAuth();
  const { fetchHouseholdsList } = useHousehold();
  const [households, setHouseholds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [autoApprove, setAutoApprove] = useState(false);
  const [creating, setCreating] = useState(false);

  const [joinOpen, setJoinOpen] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinResult, setJoinResult] = useState(null);

  const fetchHouseholds = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await fetchHouseholdsList();
      setHouseholds(list);
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to load households');
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  }, [fetchHouseholdsList]);

  useEffect(() => {
    fetchHouseholds();
  }, [fetchHouseholds]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (newName.trim().length < 2) {
      toast.error('Household name must be at least 2 characters');
      return;
    }
    setCreating(true);
    try {
      await api.post('/households', {
        name: newName.trim(),
        autoApprove,
      });
      toast.success('Household created!');
      setNewName('');
      setAutoApprove(false);
      setCreateOpen(false);
      fetchHouseholds();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not create household'));
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (cleaned.length !== 6) {
      toast.error('Invite code must be 6 characters');
      return;
    }
    setJoining(true);
    setJoinResult(null);
    try {
      const res = await api.post('/households/join', { inviteCode: cleaned });
      const data = res.data.data;
      setJoinResult(data);
      if (data.status === 'joined') {
        toast.success(`You are now a member of ${data.householdName}!`);
        fetchHouseholds();
      } else {
        toast.success(
          `Join request sent for ${data.householdName}. Waiting for admin approval.`
        );
      }
      setInviteCode('');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not join household'));
    } finally {
      setJoining(false);
    }
  };

  const closeJoinModal = () => {
    setJoinOpen(false);
    setJoinResult(null);
    setInviteCode('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#172B4D] dark:text-white">
            My Households
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400">
            Select a household to open its dashboard, or create / join one.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" onClick={() => setJoinOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Join with Code
          </Button>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Household
          </Button>
        </div>
      </div>

      {joinResult && (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            joinResult.status === 'joined'
              ? 'border-[#159B78]/30 bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/20 dark:text-[#2BB896]'
              : 'border-amber-300/60 bg-amber-50/90 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200'
          }`}
        >
          {joinResult.status === 'joined'
            ? `You are now a member of "${joinResult.householdName}".`
            : `Your request to join "${joinResult.householdName}" has been submitted and is waiting for admin approval.`}
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <Card className="text-center">
          <p className="text-sm text-[#C94F3B] dark:text-[#E88775]">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={fetchHouseholds}>
            Retry
          </Button>
        </Card>
      ) : households.length === 0 ? (
        <EmptyState
          icon={Home}
          title="No households yet"
          description="Create a new household for your apartment or join an existing one using a 6-character invite code."
          action={
            <div className="flex gap-3">
              <Button variant="secondary" onClick={() => setJoinOpen(true)}>
                Join with Code
              </Button>
              <Button onClick={() => setCreateOpen(true)}>
                Create Household
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {households.map((hh) => {
            const me = hh.members?.find(
              (m) => String(m.userId) === String(user?._id)
            );
            const isAdmin = me?.role === 'admin';
            return (
              <Link
                key={hh._id}
                to={`/households/${hh._id}/dashboard`}
                className="group block"
              >
                <Card className="h-full transition hover:border-[#087F75]/50 hover:shadow-md">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#172B4D] group-hover:text-[#087F75] dark:text-white dark:group-hover:text-[#2BB896]">
                      {hh.name}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        isAdmin
                          ? 'bg-[#DDF4EE] text-[#087F75] dark:bg-[#087F75]/25 dark:text-[#2BB896]'
                          : 'bg-[#EEF4F8] text-[#526783] dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {isAdmin && <Shield className="h-3 w-3" />}
                      {isAdmin ? 'Admin' : 'Member'}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-sm text-[#64748B] dark:text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Users className="h-4 w-4" />
                      {hh.members?.length || 0} members
                    </span>
                    <span className="rounded-lg border border-[#E2E8F0] bg-[#EEF4F8]/80 px-2.5 py-0.5 font-mono text-xs font-semibold text-[#172B4D] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {hh.inviteCode}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-end text-xs font-semibold text-[#087F75] dark:text-[#2BB896]">
                    Open Dashboard
                    <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Create Household Modal */}
      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Household"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Household Name"
            placeholder="e.g., Flat 12"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#172B4D] dark:text-slate-300">
            <input
              type="checkbox"
              checked={autoApprove}
              onChange={(e) => setAutoApprove(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#087F75] focus:ring-[#087F75]"
            />
            Auto-approve anyone who joins with the invite code
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Create
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join Household Modal */}
      <Modal
        isOpen={joinOpen}
        onClose={closeJoinModal}
        title="Join Household with Code"
      >
        <form onSubmit={handleJoin} className="space-y-4">
          <Input
            label="6-Character Invite Code"
            placeholder="e.g., ABC123"
            maxLength={6}
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            className="font-mono uppercase tracking-widest"
            required
          />

          {joinResult && (
            <div
              className={`rounded-xl border p-3 text-sm ${
                joinResult.status === 'joined'
                  ? 'border-[#159B78]/30 bg-[#DDF4EE] text-[#087F75]'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {joinResult.status === 'joined'
                ? `Success! You are now a member of ${joinResult.householdName}.`
                : `Request submitted for ${joinResult.householdName}. Waiting for admin approval.`}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={closeJoinModal}>
              Close
            </Button>
            <Button type="submit" loading={joining}>
              Join Household
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
