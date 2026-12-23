import type {
  Appointment,
  ClinicContent,
  ExpenseRecord,
  GalleryCase,
  NotificationItem,
  Patient,
  PaymentRecord,
  PublicBootstrapResponse,
  ServiceItem,
  TestimonialItem,
  ToothCondition,
} from './types';

// In-memory Bearer token (never persisted to localStorage or sessionStorage).
let adminToken: string | null = null;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function setAdminToken(token: string | null): void {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }
  const res = await fetch(path, { ...options, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `خطأ في الاتصال (${res.status})`;
    throw new ApiError(errMsg, res.status);
  }
  return data as T;
}

export interface AvailabilityResponse {
  date: string;
  isClosed: boolean;
  slots: Array<{ time: string; period: 'morning' | 'afternoon'; available: boolean }>;
}

export interface AdminStateResponse {
  content: ClinicContent;
  services: ServiceItem[];
  gallery: GalleryCase[];
  testimonials: TestimonialItem[];
  patients: Patient[];
  appointments: Appointment[];
  payments: PaymentRecord[];
  expenses: ExpenseRecord[];
  notifications: NotificationItem[];
}

export const api = {
  // Public
  getPublicBootstrap: () => apiFetch<PublicBootstrapResponse>('/api/public/bootstrap'),
  getAvailability: (date: string) =>
    apiFetch<AvailabilityResponse>(`/api/public/availability?date=${encodeURIComponent(date)}`),
  createPublicBooking: (payload: {
    serviceId: string;
    date: string;
    slot: string;
    patientName: string;
    patientPhone: string;
    notes?: string;
  }) =>
    apiFetch<Appointment>('/api/public/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  trackBooking: (reference: string, phone: string) =>
    apiFetch<{
      reference: string;
      serviceNameFr: string;
      serviceNameAr: string;
      date: string;
      slot: string;
      period: 'morning' | 'afternoon';
      status: Appointment['status'];
      patientName: string;
      priceDzd: number;
      createdAt: string;
    }>(
      `/api/public/appointments/track?reference=${encodeURIComponent(reference)}&phone=${encodeURIComponent(phone)}`
    ),

  // Auth
  getAuthStatus: () => apiFetch<{ needsSetup: boolean; usesEnvPasscode: boolean }>('/api/auth/status'),
  setupAdmin: (password: string) =>
    apiFetch<{ token: string }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  loginAdmin: (password: string) =>
    apiFetch<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiFetch<{ ok: true }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Admin
  getAdminState: () => apiFetch<AdminStateResponse>('/api/admin/state'),
  createAdminAppointment: (payload: {
    serviceId: string;
    patientId?: string;
    date: string;
    slot: string;
    patientName: string;
    patientPhone: string;
    notes?: string;
    status?: Appointment['status'];
    adminNote?: string;
  }) =>
    apiFetch<Appointment>('/api/admin/appointments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAppointment: (
    id: string,
    payload: {
      status?: Appointment['status'];
      date?: string;
      slot?: string;
      adminNote?: string;
      notes?: string;
    }
  ) =>
    apiFetch<Appointment>(`/api/admin/appointments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteAppointment: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/appointments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createPatient: (payload: Partial<Patient>) =>
    apiFetch<Patient>('/api/admin/patients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePatient: (id: string, payload: Partial<Patient>) =>
    apiFetch<Patient>(`/api/admin/patients/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deletePatient: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/patients/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  updateTooth: (patientId: string, toothNumber: number, payload: { condition: ToothCondition; notes: string }) =>
    apiFetch<Patient>(`/api/admin/patients/${encodeURIComponent(patientId)}/tooth/${toothNumber}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  addTreatment: (
    patientId: string,
    payload: {
      toothNumber?: number;
      serviceId?: string;
      title: string;
      status: 'planned' | 'in_progress' | 'completed';
      progress: number;
      costDzd: number;
      notes: string;
      date: string;
    }
  ) =>
    apiFetch<Patient>(`/api/admin/patients/${encodeURIComponent(patientId)}/treatments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTreatment: (
    patientId: string,
    trId: string,
    payload: { status?: 'planned' | 'in_progress' | 'completed'; progress?: number; notes?: string }
  ) =>
    apiFetch<Patient>(`/api/admin/patients/${encodeURIComponent(patientId)}/treatments/${encodeURIComponent(trId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTreatment: (patientId: string, trId: string) =>
    apiFetch<{ ok: true }>(`/api/admin/patients/${encodeURIComponent(patientId)}/treatments/${encodeURIComponent(trId)}`, {
      method: 'DELETE',
    }),
  addAttachment: (patientId: string, payload: { label: string; url: string; type?: string }) =>
    apiFetch<Patient>(`/api/admin/patients/${encodeURIComponent(patientId)}/attachments`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createPayment: (payload: {
    patientId: string;
    label: string;
    amountDzd: number;
    method: 'cash' | 'baridimob' | 'cib' | 'transfer';
    date: string;
    notes?: string;
  }) =>
    apiFetch<PaymentRecord>('/api/admin/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePayment: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/payments/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createExpense: (payload: Omit<ExpenseRecord, 'id' | 'refNo' | 'createdAt' | 'isDemo'>) =>
    apiFetch<ExpenseRecord>('/api/admin/expenses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateExpense: (id: string, payload: Partial<Omit<ExpenseRecord, 'id' | 'refNo' | 'createdAt' | 'isDemo'>>) =>
    apiFetch<ExpenseRecord>(`/api/admin/expenses/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteExpense: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/expenses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  uploadImage: (dataUrl: string) =>
    apiFetch<{ url: string }>('/api/admin/gallery/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),
  createGalleryCase: (payload: Omit<GalleryCase, 'id' | 'createdAt' | 'order'>) =>
    apiFetch<GalleryCase>('/api/admin/gallery', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGalleryCase: (id: string, payload: Partial<GalleryCase>) =>
    apiFetch<GalleryCase>(`/api/admin/gallery/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteGalleryCase: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/gallery/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createService: (payload: Omit<ServiceItem, 'id' | 'slug'>) =>
    apiFetch<ServiceItem>('/api/admin/services', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateService: (id: string, payload: Partial<ServiceItem>) =>
    apiFetch<ServiceItem>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteService: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/services/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  updateContent: (payload: Partial<ClinicContent>) =>
    apiFetch<ClinicContent>('/api/admin/content', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createTestimonial: (payload: Omit<TestimonialItem, 'id' | 'isDemo'>) =>
    apiFetch<TestimonialItem>('/api/admin/testimonials', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTestimonial: (id: string, payload: Partial<TestimonialItem>) =>
    apiFetch<TestimonialItem>(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTestimonial: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/testimonials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  markAllNotificationsRead: () =>
    apiFetch<{ ok: true }>('/api/admin/notifications/read-all', { method: 'POST' }),
  markNotificationRead: (id: string) =>
    apiFetch<{ ok: true }>(`/api/admin/notifications/${encodeURIComponent(id)}`, { method: 'PATCH' }),
  exportBackup: async () => {
    const headers: Record<string, string> = {};
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    const res = await fetch('/api/admin/export', { headers });
    if (!res.ok) throw new Error('تعذر تحميل النسخة الاحتياطية');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabinet-lespoir-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
