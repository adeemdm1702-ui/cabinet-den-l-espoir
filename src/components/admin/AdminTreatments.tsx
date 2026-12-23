import { useMemo, useState } from 'react';
import { Plus, Search, Trash2, CheckCircle2, Clock, Activity } from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { Lang, TreatmentStatus } from '../../types';
import { formatDzd } from '../../i18n';

interface AdminTreatmentsProps {
  data: AdminStateResponse;
  lang: Lang;
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminTreatments({ data, lang, onRefresh, notify }: AdminTreatmentsProps) {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TreatmentStatus>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    patientId: data.patients[0]?.id || '',
    title: '',
    toothNumber: '',
    costDzd: 6000,
    status: 'planned' as TreatmentStatus,
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.patients
      .flatMap((p) =>
        p.treatments.map((tr) => ({
          ...tr,
          patientId: p.id,
          patientName: p.fullName,
          fileNumber: p.fileNumber,
        }))
      )
      .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.patientName.toLowerCase().includes(q) ||
          r.fileNumber.toLowerCase().includes(q) ||
          String(r.toothNumber || '').includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.patients, statusFilter, search]);

  const totals = useMemo(() => {
    const all = data.patients.flatMap((p) => p.treatments);
    return {
      total: all.length,
      completed: all.filter((t) => t.status === 'completed').length,
      inProgress: all.filter((t) => t.status === 'in_progress').length,
      planned: all.filter((t) => t.status === 'planned').length,
      value: all.reduce((s, t) => s + t.costDzd, 0),
    };
  }, [data.patients]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!form.patientId || !form.title.trim()) return;
    try {
      await api.addTreatment(form.patientId, {
        title: form.title.trim(),
        toothNumber: form.toothNumber ? Number(form.toothNumber) : undefined,
        costDzd: Number(form.costDzd) || 0,
        status: form.status,
        progress: form.status === 'completed' ? 100 : form.status === 'in_progress' ? 50 : 0,
        notes: form.notes.trim(),
        date: form.date,
      });
      setCreateOpen(false);
      setForm({ ...form, title: '', toothNumber: '', notes: '' });
      await onRefresh();
      notify(isAr ? 'تمت إضافة خطة العلاج بنجاح.' : 'Traitement ajouté.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الإضافة' : 'Erreur');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr
              ? 'متابعة شاملة لجميع العلاجات السنية عبر كافة ملفات المرضى'
              : 'Suivi global des plans de soins'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">
            {isAr ? 'إدارة العلاجات' : 'Traitements'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          disabled={data.patients.length === 0}
          className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'إضافة علاج' : 'Nouveau traitement'}
        </button>
      </div>

      {error && (
        <div className="border border-[#D67B6E]/60 bg-[#3B1E1B] p-3 text-xs text-[#FBD5D0]">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-4">
          <p className="text-[11px] text-[#B9B3A4]">{isAr ? 'إجمالي العلاجات' : 'Total'}</p>
          <p className="mt-1 font-mono-num text-2xl font-medium text-[#FCF9F4]">{totals.total}</p>
        </div>
        <div className="border border-[#6DAA82]/25 bg-[#1B1E17] p-4">
          <p className="flex items-center gap-1.5 text-[11px] text-[#87C49C]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {isAr ? 'مكتملة' : 'Terminés'}
          </p>
          <p className="mt-1 font-mono-num text-2xl font-medium text-[#87C49C]">{totals.completed}</p>
        </div>
        <div className="border border-[#E2CB9E]/25 bg-[#1B1E17] p-4">
          <p className="flex items-center gap-1.5 text-[11px] text-[#E2CB9E]">
            <Activity className="h-3.5 w-3.5" />
            {isAr ? 'قيد الإنجاز' : 'En cours'}
          </p>
          <p className="mt-1 font-mono-num text-2xl font-medium text-[#E2CB9E]">{totals.inProgress}</p>
        </div>
        <div className="border border-[#C9AD7E]/25 bg-[#1B1E17] p-4">
          <p className="flex items-center gap-1.5 text-[11px] text-[#B9B3A4]">
            <Clock className="h-3.5 w-3.5 text-[#C9AD7E]" />
            {isAr ? 'إجمالي القيمة المفوترة' : 'Valeur totale facturée'}
          </p>
          <p className="mt-1 font-mono-num text-xl font-medium text-[#FCF9F4]">
            {formatDzd(totals.value, lang)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#C9AD7E]/20 bg-[#1B1E17] p-4">
        <div className="flex flex-wrap gap-1 bg-[#141512] p-1">
          {(['all', 'planned', 'in_progress', 'completed'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                statusFilter === s ? 'bg-[#C9AD7E] text-[#141512]' : 'text-[#B9B3A4] hover:text-white'
              }`}
            >
              {s === 'all'
                ? isAr ? 'الكل' : 'Tous'
                : s === 'planned'
                  ? isAr ? 'مبرمج' : 'Planifié'
                  : s === 'in_progress'
                    ? isAr ? 'قيد الإنجاز' : 'En cours'
                    : isAr ? 'مكتمل' : 'Terminé'}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9F998A]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث بالمريض أو العلاج أو رقم السن...' : 'Rechercher...'}
            className="w-60 border border-[#F6F2EA]/15 bg-[#141512] py-1.5 pe-3 ps-8 text-xs text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto border border-[#C9AD7E]/20 bg-[#1B1E17]">
        <table className="w-full min-w-[780px] border-collapse text-start text-xs">
          <thead>
            <tr className="border-b border-[#C9AD7E]/20 bg-[#141512] text-[#C9AD7E]">
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'العلاج' : 'Traitement'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'المريض' : 'Patient'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'السن' : 'Dent'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'التاريخ' : 'Date'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'التكلفة' : 'Coût'}</th>
              <th className="px-4 py-3 text-start font-medium">{isAr ? 'التقدم' : 'Statut'}</th>
              <th className="px-4 py-3 text-end font-medium">{isAr ? 'إجراء' : 'Action'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F6F2EA]/8">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#B9B3A4]">
                  {isAr ? 'لا توجد علاجات مطابقة.' : 'Aucun traitement trouvé.'}
                </td>
              </tr>
            ) : (
              rows.map((tr) => (
                <tr key={tr.id} className="hover:bg-[#22251D]">
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-[#FCF9F4]">{tr.title}</p>
                    {tr.notes && <p className="mt-0.5 text-[10px] text-[#9F998A]">{tr.notes}</p>}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="text-[#DFD2C0]">{tr.patientName}</p>
                    <p className="font-mono-num text-[10px] text-[#C9AD7E]">{tr.fileNumber}</p>
                  </td>
                  <td className="px-4 py-3.5 font-mono-num text-[#E2CB9E]">
                    {tr.toothNumber ? `#${tr.toothNumber}` : '—'}
                  </td>
                  <td className="px-4 py-3.5 font-mono-num text-[#DFD2C0]">{tr.date}</td>
                  <td className="px-4 py-3.5 font-mono-num font-semibold text-[#FCF9F4]">
                    {formatDzd(tr.costDzd, lang)}
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={tr.status}
                      onChange={async (e) => {
                        const next = e.target.value as TreatmentStatus;
                        await api.updateTreatment(tr.patientId, tr.id, {
                          status: next,
                          progress: next === 'completed' ? 100 : next === 'in_progress' ? 50 : 0,
                        });
                        await onRefresh();
                        notify(isAr ? 'تم تحديث حالة العلاج.' : 'Statut mis à jour.');
                      }}
                      className="border border-[#F6F2EA]/15 bg-[#141512] px-2.5 py-1 text-[11px] text-[#FCF9F4]"
                    >
                      <option value="planned">{isAr ? 'مبرمج (0%)' : 'Planifié (0%)'}</option>
                      <option value="in_progress">{isAr ? 'جاري (50%)' : 'En cours (50%)'}</option>
                      <option value="completed">{isAr ? 'مكتمل (100%)' : 'Terminé (100%)'}</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5 text-end">
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteTreatment(tr.patientId, tr.id);
                        await onRefresh();
                        notify(isAr ? 'تم حذف العلاج.' : 'Traitement supprimé.');
                      }}
                      className="p-1.5 text-[#E5988E] hover:bg-[#3B1E1B]"
                      title={isAr ? 'حذف' : 'Supprimer'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add Treatment Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-lg space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'إضافة علاج جديد لمريض' : 'Nouveau traitement'}
            </h3>
            <select
              required
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            >
              {data.patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName} ({p.fileNumber})
                </option>
              ))}
            </select>
            <input
              required
              placeholder={isAr ? 'اسم العلاج (مثال: علاج عصب ضرس 36)' : 'Intitulé du traitement'}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={11}
                max={48}
                placeholder={isAr ? 'رقم السن (اختياري)' : 'Dent FDI (opt.)'}
                value={form.toothNumber}
                onChange={(e) => setForm({ ...form, toothNumber: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <input
                type="number"
                min={0}
                required
                placeholder={isAr ? 'التكلفة (دج)' : 'Coût (DZD)'}
                value={form.costDzd}
                onChange={(e) => setForm({ ...form, costDzd: Number(e.target.value) })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as TreatmentStatus })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              >
                <option value="planned">{isAr ? 'مبرمج' : 'Planifié'}</option>
                <option value="in_progress">{isAr ? 'قيد الإنجاز' : 'En cours'}</option>
                <option value="completed">{isAr ? 'مكتمل' : 'Terminé'}</option>
              </select>
              <input
                type="date"
                dir="ltr"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
            </div>
            <textarea
              rows={2}
              placeholder={isAr ? 'ملاحظات سريرية...' : 'Notes cliniques...'}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
                {isAr ? 'حفظ العلاج' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
