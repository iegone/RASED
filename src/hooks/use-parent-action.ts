import { useCallback } from 'react';
import { useSession } from '@/context/session-context';
import { ApiError } from '@/services/api/client';

export function useParentAction() {
  const { session, refreshAccessToken } = useSession();
  return useCallback(async <T,>(request: (accessToken: string) => Promise<T>) => {
    if (!session) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
    try { return await request(session.accessToken); }
    catch (failure) {
      if (!(failure instanceof ApiError) || failure.status !== 401) throw failure;
      return request(await refreshAccessToken());
    }
  }, [refreshAccessToken, session]);
}
