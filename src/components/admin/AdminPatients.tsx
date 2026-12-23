import { useState } from 'react';
import { Plus, Search, Upload, FileText, Trash2, Edit3 } from 'lucide-react';
import type { AdminStateResponse } from '../../api';
import { api } from '../../api';
import type { Lang, Patient, ToothCondition, TreatmentStatus } from '../../types';
import { formatDzd, PAYMENT_METHOD_LABELS } from '../../i18n';
import { Odontogram } from '../Odontogram';

interface AdminPatientsProps {
  data: AdminStateResponse;
  lang: Lang;
  initialView?: 'patients' | 'records' | 'odontogram';
  onRefresh: () => Promise<void>;
  notify: (msg: string) => void;
}

export function AdminPatients({
  data,
  lang,
  initialView = 'patients',
  onRefresh,
  notify,
}: AdminPatientsProps) {
  const isAr = lang === 'ar';
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(data.patients[0]?.id || '');
  const [activeSubTab, setActiveSubTab] = useState<'profile' | 'odontogram' | 'treatments' | 'payments'>(
    initialView === 'odontogram'
      ? 'odontogram'
      : initialView === 'records'
        ? 'treatments'
        : 'profile'
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    birthYear: '',
    gender: 'F' as Patient['gender'],
    address: '',
    medicalHistory: '',
    allergies: '',
    internalNotes: '',
  });
  const [editDraft, setEditDraft] = useState<Patient | null>(null);

  const [trForm, setTrForm] = useState({
    title: '',
    toothNumber: '',
    costDzd: 5000,
    status: 'planned' as TreatmentStatus,
    progress: 0,
    notes: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = data.patients.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q) ||
      p.fileNumber.toLowerCase().includes(q)
    );
  });

  const selected = data.patients.find((p) => p.id === selectedId) || filtered[0];

  const patientPayments = selected
    ? data.payments.filter((pay) => pay.patientId === selected.id)
    : [];
  const totalCost = selected
    ? selected.treatments.reduce((sum, t) => sum + t.costDzd, 0)
    : 0;
  const totalPaid = patientPayments.reduce((sum, p) => sum + p.amountDzd, 0);
  const balance = Math.max(0, totalCost - totalPaid);

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const created = await api.createPatient(form);
      setCreateOpen(false);
      setForm({
        fullName: '',
        phone: '',
        email: '',
        birthYear: '',
        gender: 'F',
        address: '',
        medicalHistory: '',
        allergies: '',
        internalNotes: '',
      });
      await onRefresh();
      setSelectedId(created.id);
      notify(isAr ? 'تم إنشاء ملف المريض بنجاح.' : 'Dossier patient créé.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر إنشاء الملف' : 'Erreur');
    }
  };

  const handleSaveEditPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft) return;
    setError(null);
    try {
      await api.updatePatient(editDraft.id, {
        fullName: editDraft.fullName,
        phone: editDraft.phone,
        email: editDraft.email,
        address: editDraft.address,
        birthYear: editDraft.birthYear,
        gender: editDraft.gender,
        medicalHistory: editDraft.medicalHistory,
        allergies: editDraft.allergies,
        internalNotes: editDraft.internalNotes,
      });
      setEditOpen(false);
      setEditDraft(null);
      await onRefresh();
      notify(isAr ? 'تم تحديث بيانات المريض.' : 'Dossier patient mis à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر التحديث' : 'Erreur');
    }
  };

  const handleDeletePatient = async (id: string) => {
    setError(null);
    try {
      await api.deletePatient(id);
      await onRefresh();
      setSelectedId('');
      notify(isAr ? 'تم حذف ملف المريض.' : 'Dossier patient supprimé.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر الحذف' : 'Erreur');
    }
  };

  const handleUpdateTooth = async (toothNumber: number, condition: ToothCondition, notes: string) => {
    if (!selected) return;
    await api.updateTooth(selected.id, toothNumber, { condition, notes });
    await onRefresh();
    notify(isAr ? `تم حفظ حالة السن #${toothNumber}.` : `Dent #${toothNumber} mise à jour.`);
  };

  const handleAddToothTreatment = async (payload: {
    toothNumber: number;
    title: string;
    status: TreatmentStatus;
    progress: number;
    costDzd: number;
    notes: string;
    date: string;
  }) => {
    if (!selected) return;
    await api.addTreatment(selected.id, payload);
    await onRefresh();
    notify(isAr ? `تمت إضافة علاج للسن #${payload.toothNumber}.` : 'Traitement ajouté.');
  };

  const handleUpdateTreatment = async (
    trId: string,
    payload: { status?: TreatmentStatus; progress?: number }
  ) => {
    if (!selected) return;
    await api.updateTreatment(selected.id, trId, payload);
    await onRefresh();
    notify(isAr ? 'تم تحديث حالة العلاج.' : 'Traitement mis à jour.');
  };

  const handleDeleteTreatment = async (trId: string) => {
    if (!selected) return;
    await api.deleteTreatment(selected.id, trId);
    await onRefresh();
    notify(isAr ? 'تم حذف العلاج.' : 'Traitement supprimé.');
  };

  const handleAddTreatmentForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !trForm.title.trim()) return;
    await api.addTreatment(selected.id, {
      title: trForm.title.trim(),
      toothNumber: trForm.toothNumber ? Number(trForm.toothNumber) : undefined,
      costDzd: Number(trForm.costDzd) || 0,
      status: trForm.status,
      progress: trForm.status === 'completed' ? 100 : trForm.status === 'in_progress' ? 50 : 0,
      notes: trForm.notes,
      date: trForm.date,
    });
    setTrForm({ ...trForm, title: '', toothNumber: '', notes: '' });
    await onRefresh();
    notify(isAr ? 'تمت إضافة العلاج إلى الملف.' : 'Traitement ajouté.');
  };

  const handleSaveNotes = async () => {
    if (!selected || notesDraft === null) return;
    await api.updatePatient(selected.id, { internalNotes: notesDraft });
    setNotesDraft(null);
    await onRefresh();
    notify(isAr ? 'تم حفظ الملاحظات.' : 'Notes enregistrées.');
  };

  const handleUploadAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selected) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Lecture impossible'));
        reader.readAsDataURL(file);
      });
      const res = await api.uploadImage(dataUrl);
      await api.addAttachment(selected.id, {
        label: file.name.slice(0, 60),
        url: res.url,
        type: file.type,
      });
      await onRefresh();
      notify(isAr ? 'تم رفع المرفق بنجاح.' : 'Pièce jointe ajoutée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isAr ? 'تعذر رفع الصورة' : 'Erreur upload');
    } finally {
      setUploading(false);
    }
  };

  const pageHeading =
    initialView === 'odontogram'
      ? isAr
        ? 'المخطط السني التفاعلي'
        : 'Odontogramme interactif'
      : initialView === 'records'
        ? isAr
          ? 'الملفات الطبية والعلاجات'
          : 'Dossiers médicaux'
        : isAr
          ? 'إدارة المرضى'
          : 'Patients';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#C9AD7E]/15 pb-5">
        <div>
          <p className="text-xs font-medium text-[#C9AD7E]">
            {isAr
              ? 'ملفات المرضى، مخطط الفم البشري الكامل، وسجل العلاجات'
              : 'Dossiers patients & odontogramme anatomique'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-[#FCF9F4]">{pageHeading}</h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 bg-gradient-to-l from-[#C9AD7E] to-[#E2CB9E] px-5 py-2.5 text-xs font-semibold text-[#141512] hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'ملف مريض جديد' : 'Nouveau patient'}
        </button>
      </div>

      {error && (
        <div className="border border-[#D67B6E]/60 bg-[#3B1E1B] p-3 text-xs text-[#FBD5D0]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Patient list */}
        <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] lg:col-span-3">
          <div className="border-b border-[#F6F2EA]/10 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9F998A]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'بحث عن مريض...' : 'Rechercher...'}
                className="w-full border border-[#F6F2EA]/15 bg-[#141512] py-2 pe-3 ps-8 text-xs text-[#FCF9F4] placeholder-[#9F998A] focus:border-[#C9AD7E] focus:outline-none"
              />
            </div>
          </div>
          <div className="max-h-[650px] divide-y divide-[#F6F2EA]/8 overflow-y-auto">
            {filtered.map((p) => {
              const active = selected?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setNotesDraft(null);
                  }}
                  className={`flex w-full flex-col items-start border-s-2 px-4 py-3.5 text-start transition-colors ${
                    active
                      ? 'border-[#E2CB9E] bg-[#24281E] text-[#FCF9F4]'
                      : 'border-transparent text-[#DFD2C0] hover:bg-[#20231B]'
                  }`}
                >
                  <span className="text-sm font-medium">{p.fullName}</span>
                  <span className="mt-1 font-mono-num text-[11px] text-[#C9AD7E]">
                    {p.fileNumber}
                  </span>
                  <span dir="ltr" className="font-mono-num text-[10px] text-[#9F998A]">
                    {p.phone}
                  </span>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="p-6 text-center text-xs text-[#B9B3A4]">
                {isAr ? 'لا يوجد مرضى مطابقون.' : 'Aucun patient.'}
              </p>
            )}
          </div>
        </div>

        {/* Selected patient workspace */}
        <div className="space-y-5 lg:col-span-9">
          {!selected ? (
            <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-12 text-center text-sm text-[#B9B3A4]">
              {isAr ? 'اختر مريضاً من القائمة لعرض ملفه والمخطط السني.' : 'Sélectionnez un patient.'}
            </div>
          ) : (
            <>
              <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono-num text-xs text-[#E2CB9E]">
                      {selected.fileNumber}{' '}
                      {selected.isDemo && (
                        <span className="ms-2 border border-[#C9AD7E]/30 px-1.5 py-0.5 text-[10px] text-[#C9AD7E]">
                          {isAr ? 'تجريبي' : 'DÉMO'}
                        </span>
                      )}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-medium text-[#FCF9F4]">
                      {selected.fullName}
                    </h2>
                    <p className="mt-1 text-xs text-[#B9B3A4]">
                      <span dir="ltr" className="font-mono-num">{selected.phone}</span>
                      {selected.address ? ` · ${selected.address}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-end">
                      <p className="text-[10px] text-[#B9B3A4]">
                        {isAr ? 'الرصيد المتبقي' : 'Solde restant'}
                      </p>
                      <p className={`font-mono-num text-xl font-semibold ${balance > 0 ? 'text-[#E5988E]' : 'text-[#87C49C]'}`}>
                        {formatDzd(balance, lang)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditDraft({ ...selected });
                          setEditOpen(true);
                        }}
                        title={isAr ? 'تعديل الملف' : 'Modifier'}
                        className="border border-[#C9AD7E]/30 p-2 text-[#E2CB9E] hover:bg-[#C9AD7E]/15"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePatient(selected.id)}
                        title={isAr ? 'حذف الملف' : 'Supprimer'}
                        className="border border-[#D67B6E]/30 p-2 text-[#E5988E] hover:bg-[#3B1E1B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sub-tabs */}
                <div className="mt-5 flex flex-wrap gap-1 bg-[#141512] p-1">
                  {(['profile', 'odontogram', 'treatments', 'payments'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveSubTab(tab)}
                      className={`px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                        activeSubTab === tab
                          ? 'bg-[#C9AD7E] text-[#141512]'
                          : 'text-[#B9B3A4] hover:text-[#FCF9F4]'
                      }`}
                    >
                      {tab === 'profile'
                        ? isAr ? 'الملف الطبي' : 'Profil & Notes'
                        : tab === 'odontogram'
                          ? isAr ? 'المخطط السني' : 'Odontogramme'
                          : tab === 'treatments'
                            ? isAr ? 'العلاجات والمرفقات' : 'Traitements & Pièces'
                            : isAr ? 'المدفوعات' : 'Paiements'}
                    </button>
                  ))}
                </div>
              </div>

              {activeSubTab === 'odontogram' && (
                <Odontogram
                  odontogram={selected.odontogram}
                  treatments={selected.treatments}
                  lang={lang}
                  onUpdateTooth={handleUpdateTooth}
                  onAddTreatment={handleAddToothTreatment}
                  onUpdateTreatment={handleUpdateTreatment}
                  onDeleteTreatment={handleDeleteTreatment}
                />
              )}

              {activeSubTab === 'profile' && (
                <div className="grid gap-5 border border-[#C9AD7E]/20 bg-[#1B1E17] p-6 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-[#C9AD7E]">
                      {isAr ? 'التاريخ الطبي' : 'Antécédents médicaux'}
                    </p>
                    <p className="mt-1.5 text-sm text-[#FCF9F4]">
                      {selected.medicalHistory || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#C9AD7E]">
                      {isAr ? 'الحساسية الدوائية' : 'Allergies'}
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-[#E5988E]">
                      {selected.allergies || (isAr ? 'لا توجد حساسية مسجلة' : 'Aucune')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#C9AD7E]">
                      {isAr ? 'البريد الإلكتروني' : 'Email'}
                    </p>
                    <p dir="ltr" className="mt-1 text-sm text-[#DFD2C0]">
                      {selected.email || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-[#C9AD7E]">
                      {isAr ? 'سنة الميلاد' : 'Année de naissance'}
                    </p>
                    <p className="mt-1 font-mono-num text-sm text-[#DFD2C0]">
                      {selected.birthYear || '—'}
                    </p>
                  </div>
                  <div className="md:col-span-2 border-t border-[#F6F2EA]/10 pt-4">
                    <label className="mb-2 block text-xs font-medium text-[#C9AD7E]">
                      {isAr ? 'ملاحظات الطبيبة الداخلية' : 'Notes internes du cabinet'}
                    </label>
                    <textarea
                      rows={4}
                      value={notesDraft ?? selected.internalNotes}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      className="w-full border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4] focus:border-[#C9AD7E] focus:outline-none"
                    />
                    {notesDraft !== null && (
                      <button
                        type="button"
                        onClick={handleSaveNotes}
                        className="mt-2 bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]"
                      >
                        {isAr ? 'حفظ الملاحظات' : 'Enregistrer les notes'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {activeSubTab === 'treatments' && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleAddTreatmentForm}
                    className="grid gap-3 border border-[#C9AD7E]/20 bg-[#1B1E17] p-5 sm:grid-cols-2"
                  >
                    <input
                      required
                      placeholder={isAr ? 'اسم العلاج (مثال: تاج زيركون 11)' : 'Intitulé du traitement'}
                      value={trForm.title}
                      onChange={(e) => setTrForm({ ...trForm, title: e.target.value })}
                      className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4] sm:col-span-2"
                    />
                    <input
                      type="number"
                      min={11}
                      max={48}
                      placeholder={isAr ? 'رقم السن (اختياري)' : 'Dent FDI (optionnel)'}
                      value={trForm.toothNumber}
                      onChange={(e) => setTrForm({ ...trForm, toothNumber: e.target.value })}
                      className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-xs text-[#FCF9F4]"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder={isAr ? 'التكلفة (دج)' : 'Coût (DZD)'}
                      value={trForm.costDzd}
                      onChange={(e) => setTrForm({ ...trForm, costDzd: Number(e.target.value) })}
                      className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-xs text-[#FCF9F4]"
                    />
                    <select
                      value={trForm.status}
                      onChange={(e) =>
                        setTrForm({ ...trForm, status: e.target.value as TreatmentStatus })
                      }
                      className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
                    >
                      <option value="planned">{isAr ? 'مبرمج' : 'Planifié'}</option>
                      <option value="in_progress">{isAr ? 'قيد الإنجاز' : 'En cours'}</option>
                      <option value="completed">{isAr ? 'مكتمل' : 'Terminé'}</option>
                    </select>
                    <input
                      type="date"
                      dir="ltr"
                      value={trForm.date}
                      onChange={(e) => setTrForm({ ...trForm, date: e.target.value })}
                      className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-xs text-[#FCF9F4]"
                    />
                    <button
                      type="submit"
                      className="bg-[#C9AD7E] px-4 py-2 text-xs font-semibold text-[#141512] sm:col-span-2"
                    >
                      {isAr ? 'إضافة العلاج إلى خطة المريض' : 'Ajouter au plan de soin'}
                    </button>
                  </form>

                  <div className="divide-y divide-[#F6F2EA]/8 border border-[#C9AD7E]/20 bg-[#1B1E17]">
                    {selected.treatments.length === 0 ? (
                      <p className="p-8 text-center text-xs text-[#B9B3A4]">
                        {isAr ? 'لا توجد علاجات مسجلة لهذا المريض بعد.' : 'Aucun traitement enregistré.'}
                      </p>
                    ) : (
                      selected.treatments.map((tr) => (
                        <div key={tr.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                          <div>
                            <p className="font-medium text-[#FCF9F4]">
                              {tr.title}{' '}
                              {tr.toothNumber ? (
                                <span className="font-mono-num text-[#E2CB9E]">(#{tr.toothNumber})</span>
                              ) : null}
                            </p>
                            <p className="mt-0.5 font-mono-num text-[#9F998A]">
                              {tr.date} · {formatDzd(tr.costDzd, lang)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <select
                              value={tr.status}
                              onChange={async (e) => {
                                const next = e.target.value as TreatmentStatus;
                                await handleUpdateTreatment(tr.id, {
                                  status: next,
                                  progress: next === 'completed' ? 100 : next === 'in_progress' ? 50 : 0,
                                });
                              }}
                              className="border border-[#F6F2EA]/15 bg-[#141512] px-2.5 py-1 text-xs text-[#FCF9F4]"
                            >
                              <option value="planned">{isAr ? 'مبرمج' : 'Planifié'}</option>
                              <option value="in_progress">{isAr ? 'قيد الإنجاز' : 'En cours'}</option>
                              <option value="completed">{isAr ? 'مكتمل' : 'Terminé'}</option>
                            </select>
                            <span className="font-mono-num text-[#E2CB9E]">{tr.progress}%</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteTreatment(tr.id)}
                              className="p-1 text-[#E5988E] hover:bg-[#3B1E1B]"
                              title={isAr ? 'حذف' : 'Supprimer'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Attachments */}
                  <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-[#FCF9F4]">
                        {isAr ? 'الأشعة والمرفقات الطبية' : 'Radiographies & Pièces jointes'}
                      </h3>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#C9AD7E]/40 px-3 py-1.5 text-xs font-medium text-[#E2CB9E] hover:bg-[#C9AD7E]/15">
                        <Upload className="h-3.5 w-3.5" />
                        {uploading ? '...' : isAr ? 'رفع صورة أو أشعة' : 'Ajouter une image'}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handleUploadAttachment}
                        />
                      </label>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-3">
                      {selected.attachments.map((att) => (
                        <a
                          key={att.id}
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="group overflow-hidden border border-[#F6F2EA]/12 bg-[#141512]"
                        >
                          <img
                            src={att.url}
                            alt={att.label}
                            referrerPolicy="no-referrer"
                            className="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div className="flex items-center gap-1.5 p-2 text-[11px] text-[#DFD2C0]">
                            <FileText className="h-3 w-3 shrink-0 text-[#C9AD7E]" />
                            <span className="truncate">{att.label}</span>
                          </div>
                        </a>
                      ))}
                      {selected.attachments.length === 0 && (
                        <p className="py-4 text-xs text-[#9F998A] sm:col-span-3">
                          {isAr ? 'لا توجد أشعة أو مرفقات مرفوعة بعد.' : 'Aucune pièce jointe.'}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeSubTab === 'payments' && (
                <div className="border border-[#C9AD7E]/20 bg-[#1B1E17] p-5">
                  <div className="grid gap-4 border-b border-[#F6F2EA]/10 pb-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-[#B9B3A4]">{isAr ? 'إجمالي العلاجات' : 'Total soins'}</p>
                      <p className="mt-1 font-mono-num text-lg font-medium text-[#FCF9F4]">
                        {formatDzd(totalCost, lang)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#B9B3A4]">{isAr ? 'المدفوع' : 'Total réglé'}</p>
                      <p className="mt-1 font-mono-num text-lg font-medium text-[#87C49C]">
                        {formatDzd(totalPaid, lang)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-[#B9B3A4]">{isAr ? 'المتبقي' : 'Reste à payer'}</p>
                      <p className="mt-1 font-mono-num text-lg font-medium text-[#E5988E]">
                        {formatDzd(balance, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 divide-y divide-[#F6F2EA]/8">
                    {patientPayments.map((pay) => (
                      <div key={pay.id} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <p className="font-medium text-[#FCF9F4]">{pay.label}</p>
                          <p className="font-mono-num text-[#9F998A]">
                            {pay.receiptNo} · {pay.date} · {PAYMENT_METHOD_LABELS[pay.method][lang]}
                          </p>
                        </div>
                        <span className="font-mono-num font-semibold text-[#87C49C]">
                          {formatDzd(pay.amountDzd, lang)}
                        </span>
                      </div>
                    ))}
                    {patientPayments.length === 0 && (
                      <p className="py-6 text-center text-xs text-[#B9B3A4]">
                        {isAr ? 'لا توجد مدفوعات مسجلة لهذا المريض.' : 'Aucun paiement enregistré.'}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create Patient Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreatePatient}
            className="w-full max-w-lg space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'إنشاء ملف مريض جديد' : 'Nouveau dossier patient'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                placeholder={isAr ? 'الاسم الكامل' : 'Nom complet'}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <input
                required
                dir="ltr"
                placeholder="+213 6XX XX XX XX"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <input
                placeholder={isAr ? 'العنوان' : 'Adresse'}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4] sm:col-span-2"
              />
              <input
                placeholder={isAr ? 'التاريخ الطبي' : 'Antécédents médicaux'}
                value={form.medicalHistory}
                onChange={(e) => setForm({ ...form, medicalHistory: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <input
                placeholder={isAr ? 'الحساسية' : 'Allergies'}
                value={form.allergies}
                onChange={(e) => setForm({ ...form, allergies: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
                {isAr ? 'إنشاء الملف' : 'Créer le dossier'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Patient Modal */}
      {editOpen && editDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleSaveEditPatient}
            className="w-full max-w-lg space-y-4 border border-[#C9AD7E]/35 bg-[#1B1E17] p-6 text-[#F6F2EA] shadow-2xl"
          >
            <h3 className="font-display text-2xl font-medium">
              {isAr ? 'تعديل بيانات المريض' : 'Modifier le dossier patient'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                required
                value={editDraft.fullName}
                onChange={(e) => setEditDraft({ ...editDraft, fullName: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <input
                required
                dir="ltr"
                value={editDraft.phone}
                onChange={(e) => setEditDraft({ ...editDraft, phone: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 font-mono-num text-sm text-[#FCF9F4]"
              />
              <input
                placeholder={isAr ? 'العنوان' : 'Adresse'}
                value={editDraft.address}
                onChange={(e) => setEditDraft({ ...editDraft, address: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4] sm:col-span-2"
              />
              <input
                placeholder={isAr ? 'التاريخ الطبي' : 'Antécédents'}
                value={editDraft.medicalHistory}
                onChange={(e) => setEditDraft({ ...editDraft, medicalHistory: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
              <input
                placeholder={isAr ? 'الحساسية' : 'Allergies'}
                value={editDraft.allergies}
                onChange={(e) => setEditDraft({ ...editDraft, allergies: e.target.value })}
                className="border border-[#F6F2EA]/15 bg-[#141512] px-3 py-2 text-sm text-[#FCF9F4]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="border border-[#F6F2EA]/20 px-4 py-2 text-xs text-[#DFD2C0]"
              >
                {isAr ? 'إلغاء' : 'Annuler'}
              </button>
              <button type="submit" className="bg-[#C9AD7E] px-5 py-2 text-xs font-semibold text-[#141512]">
                {isAr ? 'حفظ التغييرات' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
