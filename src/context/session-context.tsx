import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { parentApi, type LoginInput, type LoginResponse } from '@/services/api/parent-api';

type Session = LoginResponse;
type SessionContextValue = {
  session: Session | null;
  loading: boolean;
  signIn(input: LoginInput): Promise<void>;
  signOut(): Promise<void>;
  refreshAccessToken(): Promise<string>;
};
const SessionContext = createContext<SessionContextValue | null>(null);
const storageKey = 'rased.session.v1';

async function readSession() {
  const raw = Platform.OS === 'web' ? globalThis.sessionStorage?.getItem(storageKey) ?? null : await SecureStore.getItemAsync(storageKey);
  if (!raw) return null;
  try { return JSON.parse(raw) as Session; } catch { return null; }
}
async function writeSession(session: Session | null) {
  if (Platform.OS === 'web') { if (session) globalThis.sessionStorage?.setItem(storageKey, JSON.stringify(session)); else globalThis.sessionStorage?.removeItem(storageKey); return; }
  if (session) await SecureStore.setItemAsync(storageKey, JSON.stringify(session), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  else await SecureStore.deleteItemAsync(storageKey);
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null); const [loading, setLoading] = useState(true);
  const refreshPromise = useRef<Promise<string> | null>(null);
  useEffect(() => { readSession().then(setSession).finally(() => setLoading(false)); }, []);
  const signIn = useCallback(async (input: LoginInput) => { const next = await parentApi.login(input); await writeSession(next); setSession(next); }, []);
  const signOut = useCallback(async () => { if (session) await parentApi.logout(session.accessToken).catch(() => undefined); await writeSession(null); setSession(null); }, [session]);
  const refreshAccessToken = useCallback(async () => {
    if (!session) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
    if (refreshPromise.current) return refreshPromise.current;

    const pending = parentApi.refresh(session.refreshToken)
      .then(async (tokens) => {
        const next = { ...session, ...tokens };
        await writeSession(next);
        setSession(next);
        return next.accessToken;
      })
      .catch(async (error: unknown) => {
        await writeSession(null);
        setSession(null);
        throw error;
      })
      .finally(() => { refreshPromise.current = null; });
    refreshPromise.current = pending;
    return pending;
  }, [session]);
  const value = useMemo(
    () => ({ session, loading, signIn, signOut, refreshAccessToken }),
    [session, loading, signIn, signOut, refreshAccessToken],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() { const value = useContext(SessionContext); if (!value) throw new Error('useSession must be used inside SessionProvider'); return value; }
