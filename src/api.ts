import type {
  AdminOverviewResponse,
  AuthUser,
  PublicSchool,
  School,
  SchoolStats,
  Teacher,
  TetReportPayload,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      ...(options?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options?.headers,
    },
    ...options,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as { error: string }).error)
        : `Request failed (${res.status})`;
    const error = new Error(errMsg) as Error & { details?: unknown; status?: number };
    error.details = data;
    error.status = res.status;
    throw error;
  }

  return data as T;
}

export const api = {
  getPublicSchools: () => request<{ schools: PublicSchool[] }>('/api/public/schools'),

  login: (username: string, password: string, expectedRole?: 'admin' | 'school') =>
    request<{ user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, expectedRole }),
    }),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => request<{ user: AuthUser }>('/api/auth/me'),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // School APIs
  getSchoolDashboard: () =>
    request<{ school: School; teachers: Teacher[]; stats: SchoolStats }>('/api/school/dashboard'),

  updateSchoolTeacher: (
    id: number,
    patch: Partial<{
      mobile: string;
      tetPassedStatus: string;
      appliedStatus: string;
      tetPaper: string;
      tetRemarks: string;
      isActive: boolean;
    }>
  ) =>
    request<{ teacher: Teacher; school: School; stats: SchoolStats }>(`/api/school/teachers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  bulkUpdateSchoolTeachers: (teacherIds: number[], tetPassedStatus: string, appliedStatus?: string) =>
    request<{ teachers: Teacher[]; school: School; stats: SchoolStats }>('/api/school/teachers/bulk', {
      method: 'POST',
      body: JSON.stringify({ teacherIds, tetPassedStatus, appliedStatus }),
    }),

  addSchoolTeacher: (payload: {
    name: string;
    cadre: string;
    designation: string;
    mainSubject: string;
    mobile: string;
    tetPassedStatus: string;
    appliedStatus: string;
    tetPaper?: string;
    tetRemarks?: string;
  }) =>
    request<{ createdId: number; teachers: Teacher[]; school: School; stats: SchoolStats }>('/api/school/teachers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitSchoolReport: () => request<{ school: School }>('/api/school/submit', { method: 'POST' }),

  reopenSchoolReport: () => request<{ school: School }>('/api/school/reopen', { method: 'POST' }),

  getSchoolReport: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<TetReportPayload>(`/api/school/report?${qs}`);
  },

  // Admin APIs
  getAdminOverview: () => request<AdminOverviewResponse>('/api/admin/overview'),

  getAdminSchoolDetail: (udise: string) =>
    request<{ school: School; teachers: Teacher[]; stats: SchoolStats }>(`/api/admin/schools/${udise}`),

  updateAdminTeacher: (
    id: number,
    patch: Partial<{
      name: string;
      mobile: string;
      tetPassedStatus: string;
      appliedStatus: string;
      tetPaper: string;
      tetRemarks: string;
      isActive: boolean;
    }>
  ) =>
    request<{ teacher: Teacher; school: School; stats: SchoolStats }>(`/api/admin/teachers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  toggleSchoolLock: (udise: string, locked: boolean) =>
    request<{ school: School }>(`/api/admin/schools/${udise}/lock`, {
      method: 'POST',
      body: JSON.stringify({ locked }),
    }),

  resetSchoolPassword: (udise: string, newPassword: string) =>
    request<{ ok: boolean; username: string }>(`/api/admin/schools/${udise}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),

  getAdminReport: (params: Record<string, string>) => {
    const qs = new URLSearchParams(params).toString();
    return request<TetReportPayload>(`/api/admin/report?${qs}`);
  },

  uploadConsolidateSheet: (file: File, mode: 'merge' | 'replace') => {
    const form = new FormData();
    form.append('file', file);
    form.append('mode', mode);
    return request<{ ok: boolean; schoolsCount: number; inserted: number; updated: number }>(
      '/api/admin/upload-consolidate',
      { method: 'POST', body: form }
    );
  },
};

