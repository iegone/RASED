import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, ApiError, type Session } from '@/services/api';

type SessionValue = { session: Session | null; loading: boolean; signIn(phone: string, password: string): Promise<void>; signOut(): Promise<void>; authorized<T>(call: (token: string) => Promise<T>): Promise<T> };
const Context = createContext<SessionValue | null>(null);
const key = 'rased.supervisor.session.v1';

async function read() { const raw = Platform.OS === 'web' ? globalThis.sessionStorage?.getItem(key) : await SecureStore.getItemAsync(key); if (!raw) return null; try { return JSON.parse(raw) as Session; } catch { return null; } }
async function write(value: Session | null) { if (Platform.OS === 'web') { if (value) globalThis.sessionStorage?.setItem(key, JSON.stringify(value)); else globalThis.sessionStorage?.removeItem(key); return; } if (value) await SecureStore.setItemAsync(key, JSON.stringify(value), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }); else await SecureStore.deleteItemAsync(key); }

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null); const [loading, setLoading] = useState(true); const refreshRef = useRef<Promise<string> | null>(null);
  useEffect(() => { read().then(setSession).finally(() => setLoading(false)); }, []);
  const signIn = useCallback(async (phone: string, password: string) => { const next = await api.login(phone, password); if (next.user.role !== 'supervisor') throw new Error('هذا الحساب ليس حساب مشرف'); await write(next); setSession(next); }, []);
  const signOut = useCallback(async () => { if (session) await api.logout(session.accessToken).catch(() => undefined); await write(null); setSession(null); }, [session]);
  const authorized = useCallback(async <T,>(call: (token: string) => Promise<T>) => {
    if (!session) throw new Error('سجّل الدخول مرة أخرى');
    try { return await call(session.accessToken); } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      if (!refreshRef.current) refreshRef.current = api.refresh(session.refreshToken).then(async (tokens) => { const next = { ...session, ...tokens }; await write(next); setSession(next); return next.accessToken; }).finally(() => { refreshRef.current = null; });
      return call(await refreshRef.current);
    }
  }, [session]);
  const value = useMemo(() => ({ session, loading, signIn, signOut, authorized }), [authorized, loading, session, signIn, signOut]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useSession() { const value = useContext(Context); if (!value) throw new Error('SessionProvider is missing'); return value; }
