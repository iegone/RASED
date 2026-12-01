import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/context/session-context';
import { ApiError } from '@/services/api/client';
import { parentApi, type DashboardResponse } from '@/services/api/parent-api';

export function useDashboard() {
  const { session, refreshAccessToken } = useSession(); const [data, setData] = useState<DashboardResponse['data'] | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState<string | null>(null);
  const fetchDashboard = useCallback(async () => {
    if (!session) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
    try {
      return await parentApi.getDashboard(session.accessToken);
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.status !== 401) throw failure;
      return parentApi.getDashboard(await refreshAccessToken());
    }
  }, [session, refreshAccessToken]);
  const reload = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData((await fetchDashboard()).data); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'تعذر تحميل البيانات'); }
    finally { setLoading(false); }
  }, [fetchDashboard]);
  useEffect(() => {
    let active = true;
    fetchDashboard()
      .then((response) => { if (active) setData(response.data); })
      .catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : 'تعذر تحميل البيانات'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchDashboard]);
  return { data, loading, error, reload };
}
