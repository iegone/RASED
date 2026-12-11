const baseUrl = (process.env.EXPO_PUBLIC_API_URL || 'https://rased-api.iegone.com').replace(/\/+$/, '');
const timeoutMs = Number(process.env.EXPO_PUBLIC_REQUEST_TIMEOUT_MS || 15000);

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
type Options = Omit<RequestInit, 'body'> & { body?: unknown; token?: string };

async function request<T>(path: string, options: Options = {}) {
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs);
  const headers = new Headers(options.headers); headers.set('Accept', 'application/json');
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  try {
    const response = await fetch(`${baseUrl}/${path.replace(/^\/+/, '')}`, { ...options, headers, signal: controller.signal, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
    const payload = response.headers.get('content-type')?.includes('application/json') ? await response.json() : await response.text();
    if (!response.ok) { const message = payload && typeof payload === 'object' && 'message' in payload ? String(payload.message) : 'تعذر تنفيذ الطلب'; throw new ApiError(message, response.status); }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') throw new ApiError('انتهت مهلة الاتصال بالسيرفر', 408);
    throw new ApiError(error instanceof Error ? error.message : 'تعذر الاتصال بالسيرفر', 0);
  } finally { clearTimeout(timer); }
}

export type Session = { accessToken: string; refreshToken: string; expiresIn: number; user: { id: string; name: string; phone: string; role: 'supervisor' } };
export type Vehicle = { id: string; number: string; plate: string; direction: 'go' | 'return' };
export type Trip = { id: string; vehicleId: string; busNumber: string; plate: string; direction: 'go' | 'return'; status: 'active' | 'scheduled'; scheduledAt: string | null; startedAt: string | null; latitude: number | null; longitude: number | null; updatedAt: string };
export type TripPermission = { id: string; type: string; permissionAt: string; notes: string | null; status: string };
export type TripChild = { id: string; name: string; grade: string; classroom: string | null; emoji: string | null; currentStatus: string; tripStatus: string; boardedAt: string | null; droppedAt: string | null; absent: boolean; permissions: TripPermission[] };
export type Dashboard = { vehicles: Vehicle[]; trip: Trip | null; children: TripChild[] };

export const api = {
  login: (phone: string, password: string) => request<Session>('api/v1/auth/login', { method: 'POST', body: { phone, password } }),
  refresh: (refreshToken: string) => request<Pick<Session, 'accessToken' | 'refreshToken' | 'expiresIn'>>('api/v1/auth/refresh', { method: 'POST', body: { refreshToken } }),
  logout: (token: string) => request<void>('api/v1/auth/logout', { method: 'POST', token, body: {} }),
  dashboard: (token: string) => request<{ data: Dashboard }>('api/v1/supervisor/dashboard', { token }),
  startTrip: (token: string, vehicleId: string, direction: 'go' | 'return') => request('api/v1/supervisor/trips', { method: 'POST', token, body: { vehicleId, direction } }),
  finishTrip: (token: string, tripId: string) => request(`api/v1/supervisor/trips/${tripId}/finish`, { method: 'POST', token, body: {} }),
  setChildStatus: (token: string, tripId: string, childId: string, status: 'boarded' | 'dropped' | 'absent') => request(`api/v1/supervisor/trips/${tripId}/children/${childId}/status`, { method: 'POST', token, body: { status } }),
};
