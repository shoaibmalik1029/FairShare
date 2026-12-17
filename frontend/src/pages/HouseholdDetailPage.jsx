import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { getSocket } from '../utils/socket';
import Loader from '../components/ui/Loader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import PullToRefresh from '../components/ui/PullToRefresh';
import DashboardTab from '../components/household/DashboardTab';
import ExpensesTab from '../components/household/ExpensesTab';
import BalancesTab from '../components/household/BalancesTab';
import SettlementsTab from '../components/household/SettlementsTab';
import RecurringTab from '../components/household/RecurringTab';
import ChoresTab from '../components/household/ChoresTab';
import ShoppingTab from '../components/household/ShoppingTab';
import MembersTab from '../components/household/MembersTab';
import BudgetsTab from '../components/household/BudgetsTab';
import ActivityTab from '../components/household/ActivityTab';

const VALID_TABS = new Set([
  'dashboard',
  'expenses',
  'balances',
  'settlements',
  'recurring',
  'chores',
  'shopping',
  'members',
  'budgets',
  'activity',
]);

export default function HouseholdDetailPage() {
  const { id, tab } = useParams();
  const { user } = useAuth();
  const { activeHousehold, loadingDetail, detailError, loadHousehold } =
    useHousehold();
  const [liveTick, setLiveTick] = useState(0);

  useEffect(() => {
    loadHousehold(id);
  }, [id, loadHousehold]);

  useEffect(() => {
    if (!id) return undefined;
    const socket = getSocket();
    socket.emit('join-household', id);

    const onUpdate = () => {
      setLiveTick((t) => t + 1);
      toast('Household updated in real time', { icon: '🔄', duration: 2000 });
    };

    socket.on('expense:updated', onUpdate);
    socket.on('settlement:updated', onUpdate);
    socket.on('chore:updated', onUpdate);
    socket.on('shopping:updated', onUpdate);

    return () => {
      socket.emit('leave-household', id);
      socket.off('expense:updated', onUpdate);
      socket.off('settlement:updated', onUpdate);
      socket.off('chore:updated', onUpdate);
      socket.off('shopping:updated', onUpdate);
    };
  }, [id]);

  const activeTab = VALID_TABS.has(tab) ? tab : 'dashboard';

  if (loadingDetail && (!activeHousehold || String(activeHousehold._id) !== String(id))) {
    return <Loader label="Loading household..." />;
  }

  if (detailError && (!activeHousehold || String(activeHousehold._id) !== String(id))) {
    return (
      <Card className="text-center">
        <p className="text-sm text-[#C94F3B] dark:text-[#E88775]">
          {detailError}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <Link to="/households">
            <Button variant="secondary">Back to Households</Button>
          </Link>
          <Button onClick={() => loadHousehold(id)}>Retry</Button>
        </div>
      </Card>
    );
  }

  if (!activeHousehold) {
    return <Loader label="Loading household..." />;
  }

  const refresh = () => loadHousehold(id);

  return (
    <PullToRefresh
      onRefresh={async () => {
        await loadHousehold(id);
        setLiveTick((t) => t + 1);
      }}
    >
      <div key={`${activeTab}-${liveTick}`} className="tab-slide-enter space-y-5">
      {activeTab === 'dashboard' && (
        <DashboardTab
          household={activeHousehold}
          currentUserId={user?._id}
        />
      )}
      {activeTab === 'expenses' && (
        <ExpensesTab
          householdId={activeHousehold._id}
          members={activeHousehold.members || []}
          myRole={activeHousehold.myRole}
          currentUserId={user?._id}
          customCategories={activeHousehold.customCategories || []}
        />
      )}
      {activeTab === 'balances' && (
        <BalancesTab
          householdId={activeHousehold._id}
          members={activeHousehold.members || []}
          currentUserId={user?._id}
        />
      )}
      {activeTab === 'settlements' && (
        <SettlementsTab
          householdId={activeHousehold._id}
          members={activeHousehold.members || []}
          currentUserId={user?._id}
          myRole={activeHousehold.myRole}
        />
      )}
      {activeTab === 'recurring' && (
        <RecurringTab
          householdId={activeHousehold._id}
          members={activeHousehold.members || []}
          myRole={activeHousehold.myRole}
          currentUserId={user?._id}
        />
      )}
      {activeTab === 'chores' && (
        <ChoresTab
          householdId={activeHousehold._id}
          members={activeHousehold.members || []}
          myRole={activeHousehold.myRole}
          currentUserId={user?._id}
        />
      )}
      {activeTab === 'shopping' && (
        <ShoppingTab
          householdId={activeHousehold._id}
          members={activeHousehold.members || []}
          currentUserId={user?._id}
          customCategories={activeHousehold.customCategories || []}
        />
      )}
      {activeTab === 'members' && (
        <MembersTab
          household={activeHousehold}
          myRole={activeHousehold.myRole}
          currentUserId={user?._id}
          onHouseholdUpdated={refresh}
        />
      )}
      {activeTab === 'budgets' && (
        <BudgetsTab
          household={activeHousehold}
          myRole={activeHousehold.myRole}
          onHouseholdUpdated={refresh}
        />
      )}
      {activeTab === 'activity' && (
        <ActivityTab householdId={activeHousehold._id} />
      )}
      </div>
    </PullToRefresh>
  );
}
