import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { z } from 'zod';
import {
  createSessionToken,
  hasEnvPasscode,
  hashPassword,
  requireAdmin,
  verifyEnvPasscode,
  verifyPasswordHash,
} from './server/auth.ts';
import { getState, runTransaction, UPLOADS_DIR } from './server/db.ts';
import type {
  Appointment,
  AppointmentStatus,
  ExpenseCategory,
  ExpenseRecord,
  GalleryCase,
  Patient,
  PaymentRecord,
  ServiceItem,
  TestimonialItem,
  ToothCondition,
} from './src/types.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '8mb' }));

// Safe baseline security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Simple helpers
function genRef(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(1000, 9999);
  return `ESP-${year}-${suffix}`;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

function getWeekdayFromIso(value: string): number {
  const d = new Date(`${value}T12:00:00Z`);
  return d.getUTCDay();
}

function normalizePhone(phone: string): string {
  return phone.replace(/[\s\-().]/g, '');
}

function isSafeImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/assets/') || url.startsWith('/api/uploads/')) return true;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

// Validation schemas
const publicBookingSchema = z.object({
  serviceId: z.string().min(1).max(80),
  date: z.string().refine(isValidIsoDate, 'Date invalide'),
  slot: z.string().regex(/^\d{2}:\d{2}$/, 'Créneau invalide'),
  patientName: z.string().trim().min(2).max(120),
  patientPhone: z.string().trim().min(8).max(24),
  notes: z.string().trim().max(500).optional().default(''),
});

const appointmentCreateAdminSchema = publicBookingSchema.extend({
  patientId: z.string().optional(),
  status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'completed']).default('confirmed'),
  adminNote: z.string().trim().max(500).optional().default(''),
});

const appointmentPatchSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'rejected', 'cancelled', 'completed']).optional(),
  date: z.string().refine(isValidIsoDate, 'Date invalide').optional(),
  slot: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  adminNote: z.string().trim().max(600).optional(),
  notes: z.string().trim().max(600).optional(),
});

const localizedSchema = z.object({
  fr: z.string().trim().max(2000),
  ar: z.string().trim().max(2000),
});

const serviceSchema = z.object({
  title: localizedSchema,
  description: localizedSchema,
  category: z.string().trim().min(1).max(60),
  durationMin: z.number().int().min(10).max(240),
  priceDzd: z.number().min(0).max(5000000),
  priceNote: localizedSchema.optional().default({ fr: 'Tarif indicatif', ar: 'سعر تقريبي' }),
  active: z.boolean().default(true),
  order: z.number().int().min(0).max(999).optional(),
});

const galleryCreateSchema = z.object({
  title: localizedSchema,
  description: localizedSchema,
  category: z.enum(['prothese', 'esthetique', 'blanchiment', 'chirurgie']),
  beforeImage: z.string().min(1).max(500).refine(isSafeImageUrl, 'URL image invalide'),
  afterImage: z.string().min(1).max(500).refine(isSafeImageUrl, 'URL image invalide'),
  isPair: z.boolean().default(true),
  published: z.boolean().default(true),
  privacyNote: localizedSchema.optional().default({
    fr: 'Photographie clinique réelle recadrée pour préserver l’anonymat du patient.',
    ar: 'صورة سريرية حقيقية مقصوصة لحماية خصوصية المريض.',
  }),
});

const patientSchema = z.object({
  fullName: z.string().trim().min(2).max(140),
  phone: z.string().trim().min(6).max(28),
  email: z.string().trim().max(120).optional().default(''),
  birthYear: z.string().trim().max(10).optional().default(''),
  gender: z.enum(['F', 'M', 'O']).default('F'),
  address: z.string().trim().max(240).optional().default(''),
  medicalHistory: z.string().trim().max(1500).optional().default(''),
  allergies: z.string().trim().max(500).optional().default(''),
  internalNotes: z.string().trim().max(2000).optional().default(''),
});

const paymentSchema = z.object({
  patientId: z.string().min(1).max(80),
  label: z.string().trim().min(2).max(180),
  amountDzd: z.number().positive().max(10000000),
  method: z.enum(['cash', 'baridimob', 'cib', 'transfer']),
  date: z.string().refine(isValidIsoDate, 'Date invalide'),
  notes: z.string().trim().max(400).optional().default(''),
  appointmentId: z.string().optional(),
});

const expenseSchema = z.object({
  category: z.enum([
    'rent',
    'electricity',
    'water',
    'materials',
    'laboratory',
    'equipment',
    'salaries',
    'maintenance',
    'marketing',
    'other',
  ]),
  title: z.string().trim().min(2).max(180),
  vendor: z.string().trim().max(140).optional().default(''),
  amountDzd: z.number().positive().max(20000000),
  date: z.string().refine(isValidIsoDate, 'Date invalide'),
  method: z.enum(['cash', 'baridimob', 'cib', 'transfer']).default('cash'),
  notes: z.string().trim().max(500).optional().default(''),
});

// Serve safely confined uploaded files
app.get('/api/uploads/:filename', (req, res) => {
  const filename = path.basename(String(req.params.filename || ''));
  if (!/^[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
    res.status(400).json({ error: 'Nom de fichier invalide.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Fichier introuvable.' });
    return;
  }
  const ext = path.extname(filename).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };
  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(resolved);
});

// ---------- PUBLIC ROUTES ----------

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', clinic: "Cabinet Dentaire L'espoir" });
});

app.get('/api/public/bootstrap', (_req, res) => {
  const state = getState();
  res.json({
    content: state.content,
    services: [...state.services].filter((s) => s.active).sort((a, b) => a.order - b.order),
    gallery: [...state.gallery].filter((g) => g.published).sort((a, b) => a.order - b.order),
    testimonials: state.testimonials.filter((t) => t.published),
  });
});

app.get('/api/public/availability', (req, res) => {
  const date = String(req.query.date || '');
  if (!isValidIsoDate(date)) {
    res.status(400).json({ error: 'Format de date invalide (YYYY-MM-DD).' });
    return;
  }
  const state = getState();
  const weekday = getWeekdayFromIso(date);
  const isClosed = weekday === state.content.closedWeekday;
  if (isClosed) {
    res.json({ date, isClosed: true, slots: [] });
    return;
  }
  const booked = new Set(
    state.appointments
      .filter((a) => a.date === date && a.status !== 'cancelled' && a.status !== 'rejected')
      .map((a) => a.slot)
  );
  const slots = state.content.workingSlots.map((time) => {
    const hour = Number(time.split(':')[0]);
    return {
      time,
      period: hour < 13 ? 'morning' : 'afternoon',
      available: !booked.has(time),
    };
  });
  res.json({ date, isClosed: false, slots });
});

app.post('/api/public/appointments', async (req, res) => {
  const parsed = publicBookingSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez vérifier les champs du formulaire.', details: parsed.error.flatten() });
    return;
  }
  const { serviceId, date, slot, patientName, patientPhone, notes } = parsed.data;
  try {
    const created = await runTransaction((state) => {
      const service = state.services.find((s) => s.id === serviceId && s.active);
      if (!service) {
        throw Object.assign(new Error('Service introuvable ou indisponible.'), { status: 404 });
      }
      if (getWeekdayFromIso(date) === state.content.closedWeekday) {
        throw Object.assign(new Error('Le cabinet est fermé le vendredi.'), { status: 400 });
      }
      if (!state.content.workingSlots.includes(slot)) {
        throw Object.assign(new Error('Créneau horaire invalide.'), { status: 400 });
      }
      const collision = state.appointments.find(
        (a) => a.date === date && a.slot === slot && a.status !== 'cancelled' && a.status !== 'rejected'
      );
      if (collision) {
        throw Object.assign(
          new Error('Ce créneau vient d’être réservé. Veuillez choisir un autre horaire.'),
          { status: 409 }
        );
      }

      let ref = genRef();
      while (state.appointments.some((a) => a.reference === ref)) {
        ref = genRef();
      }
      const hour = Number(slot.split(':')[0]);
      const nowIso = new Date().toISOString();

      const appointment: Appointment = {
        id: `apt-${crypto.randomUUID().slice(0, 8)}`,
        reference: ref,
        serviceId: service.id,
        serviceNameFr: service.title.fr,
        serviceNameAr: service.title.ar,
        patientName,
        patientPhone,
        date,
        slot,
        period: hour < 13 ? 'morning' : 'afternoon',
        status: 'pending',
        notes,
        adminNote: '',
        priceDzd: service.priceDzd,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.appointments.unshift(appointment);

      state.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        type: 'booking',
        title: {
          fr: 'Nouveau rendez-vous en ligne',
          ar: 'طلب موعد جديد عبر الموقع',
        },
        message: {
          fr: `${patientName} — ${service.title.fr} le ${date} à ${slot} (${ref}).`,
          ar: `${patientName} — ${service.title.ar} يوم ${date} الساعة ${slot} (${ref}).`,
        },
        read: false,
        createdAt: nowIso,
        relatedId: appointment.id,
      });

      return appointment;
    });
    res.status(201).json(created);
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    const message = err instanceof Error ? err.message : 'Erreur lors de la réservation.';
    res.status(status).json({ error: message });
  }
});

app.get('/api/public/appointments/track', (req, res) => {
  const ref = String(req.query.reference || '').trim().toUpperCase();
  const phone = normalizePhone(String(req.query.phone || '').trim());
  if (!ref || phone.length < 6) {
    res.status(400).json({ error: 'Référence et numéro de téléphone requis.' });
    return;
  }
  const state = getState();
  const match = state.appointments.find(
    (a) => a.reference.toUpperCase() === ref && normalizePhone(a.patientPhone).endsWith(phone.slice(-8))
  );
  if (!match) {
    res.status(404).json({ error: 'Aucun rendez-vous trouvé avec cette référence et ce numéro.' });
    return;
  }
  res.json({
    reference: match.reference,
    serviceNameFr: match.serviceNameFr,
    serviceNameAr: match.serviceNameAr,
    date: match.date,
    slot: match.slot,
    period: match.period,
    status: match.status,
    patientName: match.patientName,
    priceDzd: match.priceDzd,
    createdAt: match.createdAt,
  });
});

// ---------- AUTH ROUTES ----------

app.get('/api/auth/status', (_req, res) => {
  const state = getState();
  const envConfigured = hasEnvPasscode();
  res.json({
    needsSetup: !envConfigured && !state.admin,
    usesEnvPasscode: envConfigured,
  });
});

app.post('/api/auth/setup', async (req, res) => {
  const parsed = z.object({ password: z.string().min(6).max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
    return;
  }
  try {
    const token = await runTransaction((state) => {
      if (hasEnvPasscode() || state.admin) {
        throw Object.assign(new Error('L’accès administrateur est déjà configuré.'), { status: 409 });
      }
      const { hash, salt } = hashPassword(parsed.data.password);
      state.admin = {
        passwordHash: hash,
        passwordSalt: salt,
        claimedAt: new Date().toISOString(),
      };
      return createSessionToken('admin');
    });
    res.status(201).json({ token });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    const message = err instanceof Error ? err.message : 'Erreur de configuration.';
    res.status(status).json({ error: message });
  }
});

app.post('/api/auth/login', (req, res) => {
  const parsed = z.object({ password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Mot de passe requis.' });
    return;
  }
  const state = getState();
  const candidate = parsed.data.password;

  // Configured env passcode always overrides any claimed fallback hash
  let valid = false;
  if (hasEnvPasscode()) {
    valid = verifyEnvPasscode(candidate);
  } else if (state.admin) {
    valid = verifyPasswordHash(candidate, state.admin);
  } else {
    res.status(409).json({ error: 'Veuillez d’abord créer le mot de passe administrateur.' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'Mot de passe incorrect.' });
    return;
  }
  res.json({ token: createSessionToken('admin') });
});

app.post('/api/auth/change-password', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      currentPassword: z.string().min(1).max(128),
      newPassword: z.string().min(6).max(128),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Nouveau mot de passe invalide (minimum 6 caractères).' });
    return;
  }
  if (hasEnvPasscode()) {
    res.status(400).json({
      error: 'Le mot de passe est défini via ADMIN_PASSCODE. Modifiez-le dans les variables d’environnement.',
    });
    return;
  }
  try {
    await runTransaction((state) => {
      if (!state.admin || !verifyPasswordHash(parsed.data.currentPassword, state.admin)) {
        throw Object.assign(new Error('Mot de passe actuel incorrect.'), { status: 401 });
      }
      const { hash, salt } = hashPassword(parsed.data.newPassword);
      state.admin = { passwordHash: hash, passwordSalt: salt, claimedAt: new Date().toISOString() };
    });
    res.json({ ok: true });
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur' });
  }
});

// ---------- PROTECTED ADMIN ROUTES ----------

app.get('/api/admin/state', requireAdmin, (_req, res) => {
  const state = getState();
  res.json({
    content: state.content,
    services: [...state.services].sort((a, b) => a.order - b.order),
    gallery: [...state.gallery].sort((a, b) => a.order - b.order),
    testimonials: state.testimonials,
    patients: state.patients,
    appointments: state.appointments,
    payments: state.payments,
    expenses: state.expenses || [],
    notifications: state.notifications,
  });
});

// Admin Appointments
app.post('/api/admin/appointments', requireAdmin, async (req, res) => {
  const parsed = appointmentCreateAdminSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Champs invalides.', details: parsed.error.flatten() });
    return;
  }
  try {
    const created = await runTransaction((state) => {
      const data = parsed.data;
      const service = state.services.find((s) => s.id === data.serviceId);
      if (!service) {
        throw Object.assign(new Error('Service introuvable.'), { status: 404 });
      }
      const collision = state.appointments.find(
        (a) => a.date === data.date && a.slot === data.slot && a.status !== 'cancelled' && a.status !== 'rejected'
      );
      if (collision) {
        throw Object.assign(new Error('Ce créneau est déjà occupé.'), { status: 409 });
      }
      const nowIso = new Date().toISOString();
      const hour = Number(data.slot.split(':')[0]);
      const appointment: Appointment = {
        id: `apt-${crypto.randomUUID().slice(0, 8)}`,
        reference: genRef(),
        serviceId: service.id,
        serviceNameFr: service.title.fr,
        serviceNameAr: service.title.ar,
        patientId: data.patientId,
        patientName: data.patientName,
        patientPhone: data.patientPhone,
        date: data.date,
        slot: data.slot,
        period: hour < 13 ? 'morning' : 'afternoon',
        status: data.status,
        notes: data.notes,
        adminNote: data.adminNote,
        priceDzd: service.priceDzd,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.appointments.unshift(appointment);
      return appointment;
    });
    res.status(201).json(created);
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur' });
  }
});

app.patch('/api/admin/appointments/:id', requireAdmin, async (req, res) => {
  const parsed = appointmentPatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Mise à jour invalide.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const id = String(req.params.id);
      const apt = state.appointments.find((a) => a.id === id);
      if (!apt) throw Object.assign(new Error('Rendez-vous introuvable.'), { status: 404 });

      const nextDate = parsed.data.date ?? apt.date;
      const nextSlot = parsed.data.slot ?? apt.slot;
      const nextStatus: AppointmentStatus = parsed.data.status ?? apt.status;

      if (
        (parsed.data.date || parsed.data.slot) &&
        nextStatus !== 'cancelled' &&
        nextStatus !== 'rejected'
      ) {
        const collision = state.appointments.find(
          (a) =>
            a.id !== apt.id &&
            a.date === nextDate &&
            a.slot === nextSlot &&
            a.status !== 'cancelled' &&
            a.status !== 'rejected'
        );
        if (collision) {
          throw Object.assign(new Error('Ce créneau est déjà réservé par un autre patient.'), {
            status: 409,
          });
        }
      }

      apt.date = nextDate;
      apt.slot = nextSlot;
      apt.period = Number(nextSlot.split(':')[0]) < 13 ? 'morning' : 'afternoon';
      apt.status = nextStatus;
      if (parsed.data.adminNote !== undefined) apt.adminNote = parsed.data.adminNote;
      if (parsed.data.notes !== undefined) apt.notes = parsed.data.notes;
      apt.updatedAt = new Date().toISOString();

      state.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        type: 'status',
        title: {
          fr: 'Statut de rendez-vous mis à jour',
          ar: 'تم تحديث حالة الموعد',
        },
        message: {
          fr: `${apt.patientName} (${apt.reference}) → ${apt.status} (${apt.date} ${apt.slot}).`,
          ar: `${apt.patientName} (${apt.reference}) → ${apt.status} (${apt.date} ${apt.slot}).`,
        },
        read: true,
        createdAt: new Date().toISOString(),
        relatedId: apt.id,
      });

      return apt;
    });
    res.json(updated);
  } catch (err: unknown) {
    const status = (err as { status?: number })?.status || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Erreur' });
  }
});

app.delete('/api/admin/appointments/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.appointments = state.appointments.filter((a) => a.id !== req.params.id);
  });
  res.json({ ok: true });
});

// Admin Patients & Medical Records / Odontogram
app.post('/api/admin/patients', requireAdmin, async (req, res) => {
  const parsed = patientSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données patient invalides.' });
    return;
  }
  const created = await runTransaction((state) => {
    const seq = String(state.patients.length + 1).padStart(3, '0');
    const patient: Patient = {
      id: `pat-${crypto.randomUUID().slice(0, 8)}`,
      fileNumber: `DOS-${new Date().getFullYear()}-${seq}`,
      ...parsed.data,
      odontogram: {},
      treatments: [],
      attachments: [],
      createdAt: new Date().toISOString(),
    };
    state.patients.unshift(patient);
    return patient;
  });
  res.status(201).json(created);
});

app.patch('/api/admin/patients/:id', requireAdmin, async (req, res) => {
  const parsed = patientSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données invalides.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const p = state.patients.find((item) => item.id === req.params.id);
      if (!p) throw Object.assign(new Error('Patient introuvable.'), { status: 404 });
      Object.assign(p, parsed.data);
      return p;
    });
    res.json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.put('/api/admin/patients/:id/tooth/:tooth', requireAdmin, async (req, res) => {
  const toothNum = Number(req.params.tooth);
  if (!Number.isInteger(toothNum) || toothNum < 11 || toothNum > 48) {
    res.status(400).json({ error: 'Numéro de dent FDI invalide.' });
    return;
  }
  const parsed = z
    .object({
      condition: z.enum([
        'healthy',
        'caries',
        'filled',
        'crown',
        'root_canal',
        'missing',
        'implant',
        'extraction_planned',
      ]),
      notes: z.string().trim().max(500).default(''),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'État dentaire invalide.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const p = state.patients.find((item) => item.id === req.params.id);
      if (!p) throw Object.assign(new Error('Patient introuvable.'), { status: 404 });
      p.odontogram[String(toothNum)] = {
        number: toothNum,
        condition: parsed.data.condition as ToothCondition,
        notes: parsed.data.notes,
        updatedAt: new Date().toISOString(),
      };
      return p;
    });
    res.json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.post('/api/admin/patients/:id/treatments', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      toothNumber: z.number().int().min(11).max(48).optional(),
      serviceId: z.string().optional(),
      title: z.string().trim().min(2).max(160),
      status: z.enum(['planned', 'in_progress', 'completed']).default('planned'),
      progress: z.number().int().min(0).max(100).default(0),
      costDzd: z.number().min(0).max(5000000).default(0),
      notes: z.string().trim().max(600).default(''),
      date: z.string().refine(isValidIsoDate, 'Date invalide'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de traitement invalides.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const p = state.patients.find((item) => item.id === req.params.id);
      if (!p) throw Object.assign(new Error('Patient introuvable.'), { status: 404 });
      p.treatments.unshift({
        id: `tr-${crypto.randomUUID().slice(0, 8)}`,
        ...parsed.data,
      });
      return p;
    });
    res.status(201).json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.patch('/api/admin/patients/:id/treatments/:trId', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      status: z.enum(['planned', 'in_progress', 'completed']).optional(),
      progress: z.number().int().min(0).max(100).optional(),
      notes: z.string().trim().max(600).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Mise à jour invalide.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const p = state.patients.find((item) => item.id === req.params.id);
      if (!p) throw Object.assign(new Error('Patient introuvable.'), { status: 404 });
      const tr = p.treatments.find((t) => t.id === req.params.trId);
      if (!tr) throw Object.assign(new Error('Traitement introuvable.'), { status: 404 });
      Object.assign(tr, parsed.data);
      return p;
    });
    res.json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.post('/api/admin/patients/:id/attachments', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      label: z.string().trim().min(1).max(120),
      url: z.string().min(1).max(500).refine(isSafeImageUrl, 'URL invalide'),
      type: z.string().trim().max(60).default('image/jpeg'),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Pièce jointe invalide.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const p = state.patients.find((item) => item.id === req.params.id);
      if (!p) throw Object.assign(new Error('Patient introuvable.'), { status: 404 });
      p.attachments.unshift({
        id: `att-${crypto.randomUUID().slice(0, 8)}`,
        ...parsed.data,
        createdAt: new Date().toISOString().slice(0, 10),
      });
      return p;
    });
    res.status(201).json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

// Admin Payments / Financial Management
app.post('/api/admin/payments', requireAdmin, async (req, res) => {
  const parsed = paymentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de paiement invalides.' });
    return;
  }
  try {
    const created = await runTransaction((state) => {
      const p = state.patients.find((item) => item.id === parsed.data.patientId);
      if (!p) throw Object.assign(new Error('Patient introuvable.'), { status: 404 });
      const seq = String(state.payments.length + 1).padStart(3, '0');
      const payment: PaymentRecord = {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        receiptNo: `REC-${new Date().getFullYear()}-${seq}`,
        patientId: p.id,
        patientName: p.fullName,
        appointmentId: parsed.data.appointmentId,
        label: parsed.data.label,
        amountDzd: parsed.data.amountDzd,
        method: parsed.data.method,
        date: parsed.data.date,
        notes: parsed.data.notes,
        createdAt: new Date().toISOString(),
      };
      state.payments.unshift(payment);
      state.notifications.unshift({
        id: `notif-${crypto.randomUUID().slice(0, 8)}`,
        type: 'payment',
        title: { fr: 'Paiement encaissé', ar: 'تم تسجيل دفعة مالية' },
        message: {
          fr: `${payment.amountDzd.toLocaleString('fr-FR')} DZD — ${p.fullName} (${payment.receiptNo}).`,
          ar: `${payment.amountDzd.toLocaleString('fr-FR')} دج — ${p.fullName} (${payment.receiptNo}).`,
        },
        read: false,
        createdAt: payment.createdAt,
        relatedId: payment.id,
      });
      return payment;
    });
    res.status(201).json(created);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.delete('/api/admin/patients/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.patients = state.patients.filter((p) => p.id !== req.params.id);
  });
  res.json({ ok: true });
});

app.delete('/api/admin/patients/:id/treatments/:trId', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    const p = state.patients.find((item) => item.id === req.params.id);
    if (p) {
      p.treatments = p.treatments.filter((t) => t.id !== req.params.trId);
    }
  });
  res.json({ ok: true });
});

app.delete('/api/admin/payments/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.payments = state.payments.filter((p) => p.id !== req.params.id);
  });
  res.json({ ok: true });
});

// Admin Expenses CRUD
app.post('/api/admin/expenses', requireAdmin, async (req, res) => {
  const parsed = expenseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'بيانات المصروف غير صالحة.' });
    return;
  }
  const created = await runTransaction((state) => {
    if (!Array.isArray(state.expenses)) state.expenses = [];
    const seq = String(state.expenses.length + 1).padStart(3, '0');
    const expense: ExpenseRecord = {
      id: `exp-${crypto.randomUUID().slice(0, 8)}`,
      refNo: `EXP-${new Date().getFullYear()}-${seq}`,
      category: parsed.data.category as ExpenseCategory,
      title: parsed.data.title,
      vendor: parsed.data.vendor,
      amountDzd: parsed.data.amountDzd,
      date: parsed.data.date,
      method: parsed.data.method,
      notes: parsed.data.notes,
      createdAt: new Date().toISOString(),
    };
    state.expenses.unshift(expense);
    state.notifications.unshift({
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      type: 'expense',
      title: { fr: 'Dépense enregistrée', ar: 'تم تسجيل مصروف جديد' },
      message: {
        fr: `${expense.title} — ${expense.amountDzd.toLocaleString('fr-FR')} DZD.`,
        ar: `${expense.title} — ${expense.amountDzd.toLocaleString('ar-DZ')} دج.`,
      },
      read: false,
      createdAt: expense.createdAt,
      relatedId: expense.id,
    });
    return expense;
  });
  res.status(201).json(created);
});

app.patch('/api/admin/expenses/:id', requireAdmin, async (req, res) => {
  const parsed = expenseSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'بيانات التحديث غير صالحة.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      if (!Array.isArray(state.expenses)) state.expenses = [];
      const item = state.expenses.find((e) => e.id === req.params.id);
      if (!item) throw Object.assign(new Error('المصروف غير موجود.'), { status: 404 });
      Object.assign(item, parsed.data);
      return item;
    });
    res.json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.delete('/api/admin/expenses/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.expenses = (state.expenses || []).filter((e) => e.id !== req.params.id);
  });
  res.json({ ok: true });
});

// Admin Image Upload (base64 validated JPEG/PNG/WebP with magic-byte check)
app.post('/api/admin/gallery/upload', requireAdmin, (req, res) => {
  const parsed = z.object({ dataUrl: z.string().min(20).max(7_000_000) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Image invalide ou trop volumineuse (max 5 Mo).' });
    return;
  }
  const match = parsed.data.dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    res.status(400).json({ error: 'Format accepté : JPEG, PNG ou WebP uniquement.' });
    return;
  }
  const mime = match[1];
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 5 * 1024 * 1024) {
    res.status(400).json({ error: 'Taille maximale autorisée : 5 Mo.' });
    return;
  }
  // Verify magic bytes to prevent disguised uploads
  const isJpeg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length > 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isWebp =
    buffer.length > 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP';

  if (
    (mime === 'image/jpeg' && !isJpeg) ||
    (mime === 'image/png' && !isPng) ||
    (mime === 'image/webp' && !isWebp)
  ) {
    res.status(400).json({ error: 'Signature de fichier image invalide.' });
    return;
  }

  const ext = mime === 'image/png' ? '.png' : mime === 'image/webp' ? '.webp' : '.jpg';
  const filename = `case-${crypto.randomUUID()}${ext}`;
  const target = path.resolve(UPLOADS_DIR, filename);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Chemin invalide.' });
    return;
  }
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(target, buffer);
  res.status(201).json({ url: `/api/uploads/${filename}` });
});

// Admin Gallery CRUD
app.post('/api/admin/gallery', requireAdmin, async (req, res) => {
  const parsed = galleryCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données galerie invalides.' });
    return;
  }
  const created = await runTransaction((state) => {
    const item: GalleryCase = {
      id: `gal-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      createdAt: new Date().toISOString(),
      order: state.gallery.length + 1,
    };
    state.gallery.push(item);
    return item;
  });
  res.status(201).json(created);
});

app.patch('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
  const parsed = galleryCreateSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Mise à jour invalide.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const item = state.gallery.find((g) => g.id === req.params.id);
      if (!item) throw Object.assign(new Error('Cas clinique introuvable.'), { status: 404 });
      Object.assign(item, parsed.data);
      return item;
    });
    res.json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.delete('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.gallery = state.gallery.filter((g) => g.id !== req.params.id);
  });
  res.json({ ok: true });
});

// Admin Services CRUD
app.post('/api/admin/services', requireAdmin, async (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Service invalide.' });
    return;
  }
  const created = await runTransaction((state) => {
    const slug = parsed.data.title.fr
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const service: ServiceItem = {
      id: `srv-${crypto.randomUUID().slice(0, 8)}`,
      slug: slug || `service-${Date.now()}`,
      ...parsed.data,
      order: parsed.data.order ?? state.services.length + 1,
    };
    state.services.push(service);
    return service;
  });
  res.status(201).json(created);
});

app.patch('/api/admin/services/:id', requireAdmin, async (req, res) => {
  const parsed = serviceSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Mise à jour de service invalide.' });
    return;
  }
  try {
    const updated = await runTransaction((state) => {
      const s = state.services.find((item) => item.id === req.params.id);
      if (!s) throw Object.assign(new Error('Service introuvable.'), { status: 404 });
      Object.assign(s, parsed.data);
      return s;
    });
    res.json(updated);
  } catch (err: unknown) {
    res.status((err as { status?: number })?.status || 500).json({
      error: err instanceof Error ? err.message : 'Erreur',
    });
  }
});

app.delete('/api/admin/services/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.services = state.services.filter((s) => s.id !== req.params.id);
  });
  res.json({ ok: true });
});

// Admin CMS Content & Testimonials
app.patch('/api/admin/content', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      clinicName: z.string().trim().min(2).max(120).optional(),
      clinicNameAr: z.string().trim().min(2).max(120).optional(),
      doctorName: z.string().trim().min(2).max(120).optional(),
      doctorTitle: localizedSchema.optional(),
      doctorBio: localizedSchema.optional(),
      philosophyTitle: localizedSchema.optional(),
      philosophyBody: localizedSchema.optional(),
      heroHeadline: localizedSchema.optional(),
      heroSubheadline: localizedSchema.optional(),
      address: localizedSchema.optional(),
      phone: z.string().trim().min(6).max(32).optional(),
      email: z.string().trim().max(120).optional(),
      workingHours: localizedSchema.optional(),
      workingDaysLabel: localizedSchema.optional(),
      slotDurationMin: z.number().int().min(15).max(120).optional(),
      workingSlots: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1).max(32).optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Contenu invalide.' });
    return;
  }
  const updated = await runTransaction((state) => {
    Object.assign(state.content, parsed.data);
    return state.content;
  });
  res.json(updated);
});

app.post('/api/admin/testimonials', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      authorName: z.string().trim().min(2).max(80),
      treatment: localizedSchema,
      quote: localizedSchema,
      rating: z.number().int().min(1).max(5).default(5),
      published: z.boolean().default(true),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Témoignage invalide.' });
    return;
  }
  const created = await runTransaction((state) => {
    const t: TestimonialItem = {
      id: `test-${crypto.randomUUID().slice(0, 8)}`,
      ...parsed.data,
      isDemo: true,
    };
    state.testimonials.push(t);
    return t;
  });
  res.status(201).json(created);
});

app.patch('/api/admin/testimonials/:id', requireAdmin, async (req, res) => {
  const parsed = z
    .object({
      published: z.boolean().optional(),
      authorName: z.string().trim().min(2).max(80).optional(),
      quote: localizedSchema.optional(),
      treatment: localizedSchema.optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Mise à jour invalide.' });
    return;
  }
  const updated = await runTransaction((state) => {
    const t = state.testimonials.find((item) => item.id === req.params.id);
    if (!t) return null;
    Object.assign(t, parsed.data);
    return t;
  });
  if (!updated) {
    res.status(404).json({ error: 'Introuvable.' });
    return;
  }
  res.json(updated);
});

app.delete('/api/admin/testimonials/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    state.testimonials = state.testimonials.filter((t) => t.id !== req.params.id);
  });
  res.json({ ok: true });
});

// Admin Notifications
app.post('/api/admin/notifications/read-all', requireAdmin, async (_req, res) => {
  await runTransaction((state) => {
    for (const n of state.notifications) n.read = true;
  });
  res.json({ ok: true });
});

app.patch('/api/admin/notifications/:id', requireAdmin, async (req, res) => {
  await runTransaction((state) => {
    const n = state.notifications.find((item) => item.id === req.params.id);
    if (n) n.read = true;
  });
  res.json({ ok: true });
});

// Admin Backup Export (omits admin password hash)
app.get('/api/admin/export', requireAdmin, (_req, res) => {
  const state = getState();
  const safeExport = {
    exportedAt: new Date().toISOString(),
    content: state.content,
    services: state.services,
    gallery: state.gallery,
    testimonials: state.testimonials,
    patients: state.patients,
    appointments: state.appointments,
    payments: state.payments,
    expenses: state.expenses || [],
  };
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', 'attachment; filename="cabinet-lespoir-backup.json"');
  res.send(JSON.stringify(safeExport, null, 2));
});

// ---------- VITE DEV / STATIC PROD ----------

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cabinet Dentaire L'espoir listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
