import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/context/session-context';
import { ApiError } from '@/services/api/client';

type ResourceResponse<T> = { data: T };

export function useParentResource<T>(request: (accessToken: string) => Promise<ResourceResponse<T>>) {
  const { session, refreshAccessToken } = useSession();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
    try {
      return await request(session.accessToken);
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.status !== 401) throw failure;
      return request(await refreshAccessToken());
    }
  }, [refreshAccessToken, request, session]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try { setData((await load()).data); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'تعذر تحميل البيانات'); }
    finally { setLoading(false); }
  }, [load]);

  useEffect(() => {
    let active = true;
    load()
      .then((response) => { if (active) setData(response.data); })
      .catch((failure: unknown) => { if (active) setError(failure instanceof Error ? failure.message : 'تعذر تحميل البيانات'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [load]);

  return { data, loading, error, reload };
}
