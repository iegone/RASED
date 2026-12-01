import { apiRequest } from '@/services/api/client';

export type LoginInput = { phone: string; password: string; deviceToken?: string };
export type LoginResponse = { accessToken: string; refreshToken: string; expiresIn: number; user: { id: string; name: string; role: 'parent'; phone: string } };
export type Child = {
  id: string; name: string; grade: string; classroom: string | null; emoji: string | null; status: string;
  homeLatitude: number | null; homeLongitude: number | null; vehicleId: string | null; bus: string | null; plate: string | null;
};
export type TripChild = { id: string; name: string; status: string };
export type Trip = {
  id: string; direction: 'go' | 'return'; status: 'scheduled' | 'active' | 'completed' | 'cancelled';
  scheduledAt: string | null; startedAt: string | null; endedAt: string | null; busNumber: string; plate: string; children: TripChild[];
};
export type School = {
  id: string; name: string; address: string; phone: string | null; latitude: number | null; longitude: number | null;
  startTime: string | null; endTime: string | null;
};
export type BusAssignment = {
  direction: 'go' | 'return'; supervisorId: string; supervisorName: string; supervisorPhone: string;
};
export type ParentBus = {
  id: string; number: string; plate: string; driverName: string | null; driverPhone: string | null; assignments: BusAssignment[];
  activeTrip: null | { id: string; direction: 'go' | 'return'; status: 'active'; startedAt: string | null; latitude: number | null; longitude: number | null; updatedAt: string };
};
export type AlertItem = { id: string; type: string; title: string; body: string; readAt: string | null; createdAt: string };
export type AbsenceScope = 'go' | 'return' | 'both';
export type Absence = { id: string; childId: string; child: string; date: string; scope: AbsenceScope; notes: string | null; createdAt: string };
export type CreateAbsenceInput = { childId: string; date: string; scope: AbsenceScope; notes?: string };
export type PermissionStatus = 'pending' | 'approved' | 'rejected' | 'completed';
export type Permission = { id: string; childId: string; child: string; type: string; permissionAt: string; notes: string | null; status: PermissionStatus; createdAt: string };
export type CreatePermissionInput = { childId: string; type: string; permissionAt: string; notes?: string };
export type DashboardResponse = { data: { children: Child[]; activeTrip: null | { id: string; status: string; direction: string; busNumber: string; plate: string; driver: string; supervisor: string; latitude: number; longitude: number; updatedAt: string }; alerts: AlertItem[] } };

export const parentApi = {
  login: (input: LoginInput) => apiRequest<LoginResponse>('api/v1/auth/login', { method: 'POST', body: input }),
  refresh: (refreshToken: string) => apiRequest<Pick<LoginResponse, 'accessToken' | 'refreshToken' | 'expiresIn'>>('api/v1/auth/refresh', { method: 'POST', body: { refreshToken } }),
  logout: (accessToken: string) => apiRequest<void>('api/v1/auth/logout', { method: 'POST', accessToken, body: {} }),
  getUser: (accessToken: string) => apiRequest<unknown>('api/v1/me', { accessToken }),
  getDashboard: (accessToken: string) => apiRequest<DashboardResponse>('api/v1/parent/dashboard', { accessToken }),
  getChildren: (accessToken: string) => apiRequest<{ data: Child[] }>('api/v1/parent/children', { accessToken }),
  getTrips: (accessToken: string) => apiRequest<{ data: Trip[] }>('api/v1/parent/trips', { accessToken }),
  getSchool: (accessToken: string) => apiRequest<{ data: School }>('api/v1/parent/school', { accessToken }),
  getBus: (accessToken: string) => apiRequest<{ data: ParentBus | null }>('api/v1/parent/bus', { accessToken }),
  getAbsences: (accessToken: string) => apiRequest<{ data: Absence[] }>('api/v1/parent/absences', { accessToken }),
  addAbsence: (accessToken: string, body: CreateAbsenceInput) => apiRequest<{ data: Absence }>('api/v1/parent/absences', { method: 'POST', accessToken, body }),
  deleteAbsence: (accessToken: string, id: string) => apiRequest<void>(`api/v1/parent/absences/${id}`, { method: 'DELETE', accessToken }),
  getPermissions: (accessToken: string) => apiRequest<{ data: Permission[] }>('api/v1/parent/permissions', { accessToken }),
  addPermission: (accessToken: string, body: CreatePermissionInput) => apiRequest<{ data: Permission }>('api/v1/parent/permissions', { method: 'POST', accessToken, body }),
};
