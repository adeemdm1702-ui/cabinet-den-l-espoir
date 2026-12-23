import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseState, ExpenseRecord } from '../src/types.ts';
import { createInitialSeed } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.resolve(DATA_DIR, 'clinic-db.json');

let memoryState: DatabaseState | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function createSeedExpenses(): ExpenseRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'exp-1',
      refNo: 'EXP-2026-001',
      category: 'rent',
      title: 'إيجار مقر العيادة — شارع باستور (تجريبي)',
      vendor: 'مالك العقار',
      amountDzd: 38000,
      date: isoOffset(-25),
      method: 'transfer',
      notes: 'إيجار شهري',
      createdAt: now,
      isDemo: true,
    },
    {
      id: 'exp-2',
      refNo: 'EXP-2026-002',
      category: 'materials',
      title: 'مستلزمات الحشوات والتخدير (تجريبي)',
      vendor: 'مؤسسة تيارت للوازم الطبية',
      amountDzd: 14500,
      date: isoOffset(-18),
      method: 'cash',
      notes: 'كومبوزيت + مخدر موضعي + قفازات',
      createdAt: now,
      isDemo: true,
    },
    {
      id: 'exp-3',
      refNo: 'EXP-2026-003',
      category: 'laboratory',
      title: 'تصنيع تيجان الزيركون (تجريبي)',
      vendor: 'مخبر صناعة الأسنان',
      amountDzd: 19000,
      date: isoOffset(-12),
      method: 'baridimob',
      notes: 'تاجين زيركون + قالب تركيبة متحركة',
      createdAt: now,
      isDemo: true,
    },
    {
      id: 'exp-4',
      refNo: 'EXP-2026-004',
      category: 'electricity',
      title: 'فاتورة الكهرباء والغاز (تجريبي)',
      vendor: 'سونلغاز',
      amountDzd: 6400,
      date: isoOffset(-9),
      method: 'cib',
      notes: 'استهلاك الدورة',
      createdAt: now,
      isDemo: true,
    },
    {
      id: 'exp-5',
      refNo: 'EXP-2026-005',
      category: 'water',
      title: 'فاتورة المياه (تجريبي)',
      vendor: 'الجزائرية للمياه',
      amountDzd: 1850,
      date: isoOffset(-8),
      method: 'cash',
      notes: 'دورة شهرية',
      createdAt: now,
      isDemo: true,
    },
    {
      id: 'exp-6',
      refNo: 'EXP-2026-006',
      category: 'maintenance',
      title: 'صيانة وتعقيم جهاز الأوتوكلاف (تجريبي)',
      vendor: 'تقني الصيانة الطبية',
      amountDzd: 5500,
      date: isoOffset(-3),
      method: 'cash',
      notes: 'فحص دوري ومعايرة',
      createdAt: now,
      isDemo: true,
    },
    {
      id: 'exp-7',
      refNo: 'EXP-2026-007',
      category: 'marketing',
      title: 'حملة تواصل اجتماعي محلية (تجريبي)',
      vendor: 'إعلان رقمي',
      amountDzd: 3200,
      date: isoOffset(-1),
      method: 'cib',
      notes: 'التعريف بالخدمات الجديدة',
      createdAt: now,
      isDemo: true,
    },
  ];
}

function ensureDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function migrateState(parsed: DatabaseState): { state: DatabaseState; changed: boolean } {
  let changed = false;
  if (!Array.isArray(parsed.expenses)) {
    parsed.expenses = createSeedExpenses();
    changed = true;
  }
  if (!parsed.content.doctorNameAr) {
    parsed.content.doctorNameAr = 'الدكتورة بن عربية';
    changed = true;
  }
  if (!Array.isArray(parsed.notifications)) {
    parsed.notifications = [];
    changed = true;
  }
  return { state: parsed, changed };
}

function loadFromDisk(): DatabaseState {
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (parsed && Array.isArray(parsed.services) && Array.isArray(parsed.appointments)) {
        const { state, changed } = migrateState(parsed);
        if (changed) persistToDisk(state);
        return state;
      }
    } catch (err) {
      console.error('Could not parse existing DB file, reinitializing:', err);
    }
  }
  const initial = createInitialSeed();
  initial.expenses = createSeedExpenses();
  persistToDisk(initial);
  return initial;
}

function persistToDisk(state: DatabaseState): void {
  ensureDirs();
  const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function getState(): DatabaseState {
  if (!memoryState) {
    memoryState = loadFromDisk();
  }
  return memoryState;
}

/**
 * Serialized atomic transaction helper preventing race conditions and double bookings.
 */
export function runTransaction<T>(fn: (state: DatabaseState) => T): Promise<T> {
  const next = writeQueue.then(() => {
    const current = getState();
    const result = fn(current);
    persistToDisk(current);
    return result;
  });
  writeQueue = next.catch(() => undefined);
  return next;
}
