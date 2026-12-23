export type Lang = 'ar' | 'fr';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'cancelled'
  | 'completed';

export type ToothCondition =
  | 'healthy'
  | 'caries'
  | 'filled'
  | 'crown'
  | 'root_canal'
  | 'missing'
  | 'implant'
  | 'extraction_planned';

export type TreatmentStatus = 'planned' | 'in_progress' | 'completed';

export type GalleryCategory =
  | 'prothese'
  | 'esthetique'
  | 'blanchiment'
  | 'chirurgie';

export type ExpenseCategory =
  | 'rent'
  | 'electricity'
  | 'water'
  | 'materials'
  | 'laboratory'
  | 'equipment'
  | 'salaries'
  | 'maintenance'
  | 'marketing'
  | 'other';

export interface LocalizedText {
  fr: string;
  ar: string;
}

export interface ServiceItem {
  id: string;
  slug: string;
  title: LocalizedText;
  description: LocalizedText;
  category: string;
  durationMin: number;
  priceDzd: number;
  priceNote: LocalizedText;
  active: boolean;
  order: number;
}

export interface GalleryCase {
  id: string;
  title: LocalizedText;
  description: LocalizedText;
  category: GalleryCategory;
  beforeImage: string;
  afterImage: string;
  isPair: boolean;
  published: boolean;
  privacyNote: LocalizedText;
  createdAt: string;
  order: number;
}

export interface TestimonialItem {
  id: string;
  authorName: string;
  treatment: LocalizedText;
  quote: LocalizedText;
  rating: number;
  published: boolean;
  isDemo: true;
}

export interface ClinicContent {
  clinicName: string;
  clinicNameAr: string;
  doctorName: string;
  doctorNameAr?: string;
  doctorTitle: LocalizedText;
  doctorBio: LocalizedText;
  philosophyTitle: LocalizedText;
  philosophyBody: LocalizedText;
  heroHeadline: LocalizedText;
  heroSubheadline: LocalizedText;
  address: LocalizedText;
  phone: string;
  email: string;
  workingHours: LocalizedText;
  workingDaysLabel: LocalizedText;
  slotDurationMin: number;
  workingSlots: string[];
  closedWeekday: number; // 5 = Friday
}

export interface Appointment {
  id: string;
  reference: string;
  serviceId: string;
  serviceNameFr: string;
  serviceNameAr: string;
  patientId?: string;
  patientName: string;
  patientPhone: string;
  date: string; // YYYY-MM-DD
  slot: string; // e.g. "09:00"
  period: 'morning' | 'afternoon';
  status: AppointmentStatus;
  notes: string;
  adminNote: string;
  priceDzd: number;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface ToothRecord {
  number: number; // FDI 11..48
  condition: ToothCondition;
  notes: string;
  updatedAt: string;
}

export interface TreatmentRecord {
  id: string;
  toothNumber?: number;
  serviceId?: string;
  title: string;
  status: TreatmentStatus;
  progress: number; // 0..100
  costDzd: number;
  notes: string;
  date: string;
}

export interface PatientAttachment {
  id: string;
  label: string;
  url: string;
  type: string;
  createdAt: string;
}

export interface Patient {
  id: string;
  fileNumber: string;
  fullName: string;
  phone: string;
  email: string;
  birthYear?: string;
  gender: 'F' | 'M' | 'O';
  address: string;
  medicalHistory: string;
  allergies: string;
  internalNotes: string;
  odontogram: Record<string, ToothRecord>;
  treatments: TreatmentRecord[];
  attachments: PatientAttachment[];
  createdAt: string;
  isDemo?: boolean;
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  patientId: string;
  patientName: string;
  appointmentId?: string;
  label: string;
  amountDzd: number;
  method: 'cash' | 'baridimob' | 'cib' | 'transfer';
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface ExpenseRecord {
  id: string;
  refNo: string;
  category: ExpenseCategory;
  title: string;
  vendor: string;
  amountDzd: number;
  date: string; // YYYY-MM-DD
  method: 'cash' | 'baridimob' | 'cib' | 'transfer';
  notes: string;
  createdAt: string;
  isDemo?: boolean;
}

export interface NotificationItem {
  id: string;
  type: 'booking' | 'status' | 'payment' | 'expense' | 'system';
  title: LocalizedText;
  message: LocalizedText;
  read: boolean;
  createdAt: string;
  relatedId?: string;
}

export interface AdminAuthRecord {
  passwordHash: string;
  passwordSalt: string;
  claimedAt: string;
}

export interface DatabaseState {
  admin: AdminAuthRecord | null;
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

export interface PublicBootstrapResponse {
  content: ClinicContent;
  services: ServiceItem[];
  gallery: GalleryCase[];
  testimonials: TestimonialItem[];
}
