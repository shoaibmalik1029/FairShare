import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import Loader from '../components/ui/Loader';
import Card from '../components/ui/Card';
import Button from '../components/ui/Button';
import DashboardTab from '../components/household/DashboardTab';
import ExpensesTab from '../components/household/ExpensesTab';
import BalancesTab from '../components/household/BalancesTab';
import SettlementsTab from '../components/household/SettlementsTab';
import MembersTab from '../components/household/MembersTab';
import BudgetsTab from '../components/household/BudgetsTab';
import ActivityTab from '../components/household/ActivityTab';

const VALID_TABS = new Set([
  'dashboard',
  'expenses',
  'balances',
  'settlements',
  'members',
  'budgets',
  'activity',
]);

export default function HouseholdDetailPage() {
  const { id, tab } = useParams();
  const { user } = useAuth();
  const { activeHousehold, loadingDetail, detailError, loadHousehold } =
    useHousehold();

  useEffect(() => {
    loadHousehold(id);
  }, [id, loadHousehold]);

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
    <div className="space-y-5">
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
  );
}
