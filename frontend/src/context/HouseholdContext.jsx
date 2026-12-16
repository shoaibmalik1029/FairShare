import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const HouseholdContext = createContext(null);

export function HouseholdProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [households, setHouseholds] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [activeHousehold, setActiveHousehold] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState('');

  const fetchHouseholdsList = useCallback(async () => {
    if (!isAuthenticated) {
      setHouseholds([]);
      return [];
    }
    setLoadingList(true);
    try {
      const res = await api.get('/households');
      const list = res.data.data.households || [];
      setHouseholds(list);
      return list;
    } catch {
      return [];
    } finally {
      setLoadingList(false);
    }
  }, [isAuthenticated]);

  const loadHousehold = useCallback(async (id) => {
    if (!id) {
      setActiveHousehold(null);
      return null;
    }
    setLoadingDetail(true);
    setDetailError('');
    try {
      const res = await api.get(`/households/${id}`);
      const hh = res.data.data.household;
      setActiveHousehold(hh);
      localStorage.setItem('lastHouseholdId', id);
      return hh;
    } catch (err) {
      setDetailError(
        err?.response?.data?.message || 'Failed to load household'
      );
      setActiveHousehold(null);
      return null;
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      fetchHouseholdsList();
    } else {
      setHouseholds([]);
      setActiveHousehold(null);
    }
  }, [isAuthenticated, fetchHouseholdsList]);

  return (
    <HouseholdContext.Provider
      value={{
        households,
        loadingList,
        fetchHouseholdsList,
        activeHousehold,
        setActiveHousehold,
        loadingDetail,
        detailError,
        loadHousehold,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold() {
  const ctx = useContext(HouseholdContext);
  if (!ctx) {
    throw new Error('useHousehold must be used inside HouseholdProvider');
  }
  return ctx;
}
