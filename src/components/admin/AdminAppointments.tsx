import { useMemo, useState } from 'react';
import {
  Check,
  X,
  CalendarClock,
  Plus,
  Search,
  Trash2,
  CheckCheck,
  Eye,
} from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { Appointment, AppointmentStatus, Lang } from '../../types';
import { formatDzd, STATUS_LABELS } from '../../i18n';

interface AdminAppointmentsProps {
  data: AdminStateResponse;
  lang: Lang;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

const STATUS_BADGE: Record<AppointmentStatus, string> = {
  pending: 'border-[#E2CB9E]/45 bg-[#3A311E] text-[#F1DFB6]',
  confirmed: 'border-[#6DAA82]/45 bg-[#1D3525] text-[#9ED4B0]',
  completed: 'border-[#85AED9]/45 bg-[#1D2B3A] text-[#B2D0F0]',
  cancelled: 'border-[#F6F2EA]/20 bg-[#252621] text-[#B9B3A4]',
  rejected: 'border-[#D67B6E]/45 bg-[#3B1E1B] text-[#F0B0A7]',
};

export function AdminAppointments({ data, lang, onRefresh, notify }: AdminAppointmentsProps) {
  const isAr = lang === 'ar';
  const [viewMode, setViewMode] = useState<'list' | 'day' | 'week' | 'month'>('list');
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rescheduleApt, setRescheduleApt] = useState<Appointment | null>(null);
  const [detailApt, setDetailApt] = useState<Appointment | null>(null);
  const [adminNoteDraft, setAdminNoteDraft] = useState('');
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    serviceId: data.services[0]?.id || '',
    patientName: '',
    patientPhone: '',
    date: new Date().toISOString().slice(0, 10),
    slot: data.content.workingSlots[0] || '09:00',
    notes: '',
    status: 'confirmed' as AppointmentStatus,
  });
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.appointments
      .filter((a) => (statusFilter === 'all' ? true : a.status === statusFilter))
      .filter((a) => {
        if (viewMode === 'day') return a.date === selectedDate;
        if (viewMode === 'week') {
          const base = new Date(`${selectedDate}T12:00:00Z`).getTime();
          const cur = new Date(`${a.date}T12:00:00Z`).getTime();
          const diffDays = (cur - base) / (1000 * 60 * 60 * 24);
          return diffDays >= -1 && diffDays <= 6;
        }
        if (viewMode === 'month') {
          return a.date.slice(0, 7) === selectedDate.slice(0, 7);
        }
        return true;
      })
      .filter((a) => {
        if (!q) return true;
        return (
          a.patientName.toLowerCase().includes(q) ||
          a.patientPhone.toLowerCase().includes(q) ||
          a.reference.toLowerCase().includes(q) ||
          a.serviceNameFr.toLowerCase().includes(q) ||
          a.serviceNameAr.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => `${a.date} ${a.slot}`.localeCompare(`${b.date} ${b.slot}`));
  }, [data.appointments, statusFilter, search, viewMode, selectedDate]);

  const updateStatus = async (apt: Appointment, status: AppointmentStatus) => {
    setError(null);
    try {
      await api.updateAppointment(apt.id, { status });
      await onRefresh();
      notify(`${apt.reference} → ${STATUS_LABELS[status][lang]}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر التحديث' : 'Erreur');
    }
  };

  const handleSaveAdminNote = async () => {
    if (!detailApt) return;
    try {
      await api.updateAppointment(detailApt.id, { adminNote: adminNoteDraft });
      await onRefresh();
      setDetailApt(null);
      notify(isAr ? 'تم حفظ ملاحظة الطبيبة.' : 'Note interne enregistrée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الحفظ' : 'Erreur');
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleApt) return;
    setError(null);
    try {
      await api.updateAppointment(rescheduleApt.id, {
        date: newDate,
        slot: newSlot,
        status: 'confirmed',
      });
      setRescheduleApt(null);
      await onRefresh();
      notify(isAr ? 'تمت إعادة جدولة الموعد بنجاح.' : 'Rendez-vous reprogrammé.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعارض في التوقيت' : 'Erreur');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createAdminAppointment(newForm);
      setCreateOpen(false);
      setNewForm({ ...newForm, patientName: '', patientPhone: '', notes: '' });
      await onRefresh();
      notify(isAr ? 'تمت إضافة الموعد بنجاح.' : 'Rendez-vous ajouté.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر إنشاء الموعد' : 'Erreur');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteAppointment(id);
      await onRefresh();
      notify(isAr ? 'تم حذف الموعد.' : 'Rendez-vous supprimé.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الحذف' : 'Erreur');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr
              ? 'الجدولة اليومية والأسبوعية والشهرية ومنع الحجز المزدوج'
              : 'Calendrier & gestion des rendez-vous'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {isAr ? 'إدارة المواعيد' : 'Rendez-vous'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'إضافة موعد جديد' : 'Nouveau rendez-vous'}
        </button>
      </div>

      {error && (
        <div className="border border-[#D67B6E]/60 bg-[#3B1E1B] p-3 text-xs text-[#FBD5D0]">
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#C9AD7E]/20 bg-[#1B1E17] p-4">
        <div className="flex flex-wrap items-center gap-1 bg-[#141512] p-1">
          {(['list', 'day', 'week', 'month'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === m
                  ? 'bg-[#C9AD7E] text-[#141512]'
                  : 'text-[#B9B3A4] hover:text-[#FCF9F4]'
              }`}
            >
              {m === 'list'
                ? isAr ? 'الكل' : 'Liste'
                : m === 'day'
                  ? isAr ? 'يومي' : 'Jour'
                  : m === 'week'
                    ? isAr ? 'أسبوعي' : 'Semaine'
                    : isAr ? 'شهري' : 'Mois'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode !== 'list' && (
            <input
              type="date"
              dir="ltr"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-1.5 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
            />
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | AppointmentStatus)}
            className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-1.5 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
          >
            <option value="all">{isAr ? 'كل الحالات' : 'Tous les statuts'}</option>
            {(['pending', 'confirmed', 'completed', 'cancelled', 'rejected'] as const).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s][lang]}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9F998A]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالاسم أو الرمز...' : 'Nom, tél, référence...'}
              className="w-52 border border-[#F6F2EA]/15 bg-[#141512] py-1.5 pe-3 ps-8 text-xs text-[#FCF9F4] placeholder-[#9F998A] focus:border-[#C9AD7E] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-[#C9AD7E]/20 bg-[#1B1E17]">
        <table className="w-full min-w-[860px] border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-[#C9AD7E]/20 bg-[#141512] text-[#C9AD7E]">
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'المرجع' : 'Référence'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'المريض' : 'Patient'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'العلاج' : 'Soin'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'التاريخ والوقت' : 'Date & heure'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'الحالة' : 'Statut'}</th>
              <th className="px-4 py-3 text-end font-medium">{isAr ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6F2EA]/8">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#B9B3A4]">
                  {isAr ? 'لا توجد مواعيد مطابقة للبحث أو التاريخ المحدد.' : 'Aucun rendez-vous trouvé.'}
                </td>
              </tr>
            ) : (
              filtered.map((apt) => (
                <tr key={apt.id} className="transition-colors hover:bg-[#22251D]">
                  <td className="px-4 py-3.5 font-mono-num font-medium text-[#E2CB9E]">
                    {apt.reference}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#FCF9F4]">{apt.patientName}</p>
                    <p dir="ltr" className="font-mono-num text-[11px] text-[#9F998A]">
                      {apt.patientPhone}
                    </p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-[#DFD2C0]">{isAr ? apt.serviceNameAr : apt.serviceNameFr}</p>
                    <p className="font-mono-num text-[11px] text-[#9F998A]">
                      {formatDzd(apt.priceDzd, lang)}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 font-mono-num text-[#FCF9F4]">
                    {apt.date} · <span className="text-[#E2CB9E]">{apt.slot}</span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-block border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_BADGE[apt.status]}`}>
                      {STATUS_LABELS[apt.status][lang]}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setDetailApt(apt);
                          setAdminNoteDraft(apt.adminNote || '');
                        }}
                        title={isAr ? 'تفاصيل' : 'Détails'}
                        className="border border-[#F6F2EA]/15 p-1.5 text-[#DFD2C0] hover:border-[#C9AD7E] hover:text-[#E2CB9E]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      {apt.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => updateStatus(apt, 'confirmed')}
                            title={isAr ? 'تأكيد' : 'Confirmer'}
                            className="border border-[#6DAA82]/50 p-1.5 text-[#87C49C] hover:bg-[#1D3525]"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStatus(apt, 'rejected')}
                            title={isAr ? 'رفض' : 'Refuser'}
                            className="border border-[#D67B6E]/50 p-1.5 text-[#E5988E] hover:bg-[#3B1E1B]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                      {apt.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(apt, 'completed')}
                          title={isAr ? 'إتمام الجلسة' : 'Marquer terminé'}
                          className="border border-[#85AED9]/50 p-1.5 text-[#B2D0F0] hover:bg-[#1D2B3A]"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleApt(apt);
                          setNewDate(apt.date);
                          setNewSlot(apt.slot);
                        }}
                        title={isAr ? 'إعادة جدولة' : 'Reprogrammer'}
                        className="border border-[#C9AD7E]/30 p-1.5 text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
                      >
                        <CalendarClock className="h-3.5 w-3.5" />
                      </button>
                      {apt.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => updateStatus(apt, 'cancelled')}
                          className="border border-[#F6F2EA]/15 px-2 py-1 text-[11px] text-[#B9B3A4] hover:bg-[#252621]"
                        >
                          {isAr ? 'إلغاء' : 'Annuler'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(apt.id)}
                        title={isAr ? 'حذف' : 'Supprimer'}
                        className="p-1.5 text-[#E5988E]/80 hover:bg-[#3B1E1B]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Details Modal */}
      {detailApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono-num text-xs text-[#E2CB9E]">{detailApt.reference}</p>
                <h3 className="mt-1 font-display text-2xl font-medium">{detailApt.patientName}</h3>
              </div>
              <button type="button" onClick={() => setDetailApt(null)} className="text-[#B9B3A4] hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-1.5 border-y border-[#F6F2EA]/10 py-3 text-xs text-[#DFD2C0]">
              <p><strong className="text-[#C9AD7E]">{isAr ? 'الهاتف:' : 'Téléphone :'}</strong> <span dir="ltr" className="font-mono-num">{detailApt.patientPhone}</span></p>
              <p><strong className="text-[#C9AD7E]">{isAr ? 'العلاج:' : 'Soin :'}</strong> {isAr ? detailApt.serviceNameAr : detailApt.serviceNameFr}</p>
              <p><strong className="text-[#C9AD7E]">{isAr ? 'الموعد:' : 'Créneau :'}</strong> <span className="font-mono-num">{detailApt.date} · {detailApt.slot}</span></p>
              <p><strong className="text-[#C9AD7E]">{isAr ? 'ملاحظات المريض:' : 'Notes patient :'}</strong> {detailApt.notes || '—'}</p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs text-[#C9AD7E]">
                {isAr ? 'ملاحظة داخلية للطبيبة' : 'Note interne'}
              </label>
              <textarea
                rows={3}
                value={adminNoteDraft}
                onChange={(e) => setAdminNoteDraft(e.target.value)}
                className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDetailApt(null)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
                {isAr ? 'إغلاق' : 'Fermer'}
              </button>
              <button
                type="button"
                onClick={handleSaveAdminNote}
                className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]"
              >
                {isAr ? 'حفظ الملاحظة' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleApt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleReschedule}
            className="w-full max-w-md space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'إعادة جدولة الموعد' : 'Reprogrammer le rendez-vous'}
            </h3>
            <p className="text-xs text-[#B9B3A4]">
              {rescheduleApt.patientName} · <span className="font-mono-num text-[#E2CB9E]">{rescheduleApt.reference}</span>
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="date"
                required
                dir="ltr"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <select
                value={newSlot}
                onChange={(e) => setNewSlot(e.target.value)}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              >
                {data.content.workingSlots.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleApt(null)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
                {isAr ? 'تأكيد الموعد الجديد' : 'Valider'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Appointment Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'إضافة موعد مباشر' : 'Nouveau rendez-vous'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder={isAr ? 'الاسم الكامل للمريض' : 'Nom complet'}
                value={newForm.patientName}
                onChange={(e) => setNewForm({ ...newForm, patientName: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <input
                required
                dir="ltr"
                placeholder="+213 6XX XX XX XX"
                value={newForm.patientPhone}
                onChange={(e) => setNewForm({ ...newForm, patientPhone: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <select
                value={newForm.serviceId}
                onChange={(e) => setNewForm({ ...newForm, serviceId: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4] sm:col-span-2"
              >
                {data.services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title[lang]} — {formatDzd(s.priceDzd, lang)}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                dir="ltr"
                value={newForm.date}
                onChange={(e) => setNewForm({ ...newForm, date: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <select
                value={newForm.slot}
                onChange={(e) => setNewForm({ ...newForm, slot: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              >
                {data.content.workingSlots.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              placeholder={isAr ? 'ملاحظات أو تفاصيل الحالة…' : 'Notes...'}
              value={newForm.notes}
              onChange={(e) => setNewForm({ ...newForm, notes: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
                {isAr ? 'تسجيل الموعد' : 'Créer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
